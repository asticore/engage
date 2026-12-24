/**
 * Reward events and the points total per user, in plain SQL on D1. Rewards have no tables of their own: an event is a row
 * in the audit log (`eg_audit_log`) with `reward_day` and `reward_points` filled in, and the total is
 * `eg_users.reward_points` (migration 20270419_100000_rewards_in_existing_tables). The log's retention and clear leave
 * these rows alone, and the log screens do not list them (features/security/auditConstants.ts).
 *
 * This is storage only. Callers decide which actions count, how many points they are worth and whether the user has
 * rewards switched on. An action worth 0 points is still recorded, so a streak can count its day.
 */

import { REWARD_PREFIX } from '@/features/security/auditConstants'

/**
 * The events as `id, user_id, action, item_id, points, day`, to read from: `SELECT ... FROM ${REWARD_EVENTS} WHERE
 * user_id = ?1`. Always filter by user, which is what the index starts with.
 */
export const REWARD_EVENTS = `(SELECT id, actor_id AS user_id, substr(action, ${REWARD_PREFIX.length + 1}) AS action, document_id AS item_id, reward_points AS points, reward_day AS day FROM eg_audit_log WHERE reward_points IS NOT NULL)`

type Stmt = { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results?: T[] }>; run: () => Promise<unknown> } }
export type RewardsD1 = { prepare: (sql: string) => Stmt }

export type RewardEvent = {
  userId: number
  /** What was done, for example `page.publish`. */
  action: string
  /** What it was done to, unique across the site, for example `pages:12`. */
  itemId: string
  points: number
  /** `YYYY-MM-DD` in the site's time zone (`dayKeyIn` in features/calendar/model.ts). */
  day: string
  /** The most points this action can earn the user in one day. An award that would go over it is cut to what is left. */
  dailyCap?: number
  /**
   * `true` is for "first" awards (first page, first sale): stored once ever for this user and action, whatever the item or
   * day. `'item'` stores the action once ever for this item, so publishing the same page again earns nothing.
   */
  once?: boolean | 'item'
}

/** `recorded` is false when the event was already stored. `points` is what was really earned, which can be 0. */
export type RewardResult = { recorded: boolean; points: number }

const DAY = /^\d{4}-\d{2}-\d{2}$/

const all = async <T>(d1: RewardsD1, sql: string, ...args: unknown[]): Promise<T[]> => (await d1.prepare(sql).bind(...args).all<T>()).results ?? []

/**
 * Stores one event. The same action on the same item counts once a day, and a `once` action a single time. These rules
 * and the daily cap are decided inside the one INSERT, so two requests at the same moment cannot both earn.
 */
export async function recordReward(d1: RewardsD1, event: RewardEvent, now: Date = new Date()): Promise<RewardResult> {
  const { userId, action, itemId, points, day, dailyCap, once } = event
  if (!Number.isInteger(userId) || userId <= 0 || !action || !itemId || !DAY.test(day) || !Number.isInteger(points) || points < 0) {
    throw new Error('A reward event needs a user, an action, an item, a YYYY-MM-DD day and whole points of 0 or more.')
  }
  const [row] = await all<{ points: number }>(
    d1,
    `INSERT INTO eg_audit_log (actor_id, action, document_id, reward_points, reward_day, created_at, updated_at)
     SELECT ?1, ?2, ?3,
       CASE
         WHEN ?6 IS NULL THEN ?4
         ELSE MAX(0, MIN(?4, ?6 - (SELECT COALESCE(SUM(reward_points), 0) FROM eg_audit_log WHERE actor_id = ?1 AND reward_day = ?5 AND action = ?2 AND reward_points IS NOT NULL)))
       END,
       ?5, ?7, ?7
     WHERE ?8 = 0 OR NOT EXISTS (SELECT 1 FROM eg_audit_log WHERE actor_id = ?1 AND action = ?2 AND reward_points IS NOT NULL AND (?8 = 1 OR document_id = ?3))
     ON CONFLICT (actor_id, reward_day, document_id, action) WHERE reward_points IS NOT NULL DO NOTHING
     RETURNING reward_points AS points`,
    userId, `${REWARD_PREFIX}${action}`, itemId, points, day, dailyCap ?? null, now.toISOString(), once === 'item' ? 2 : once ? 1 : 0,
  )
  if (!row) return { recorded: false, points: 0 }
  const earned = Number(row.points)
  if (earned > 0) await refreshTotal(d1, userId)
  return { recorded: true, points: earned }
}

/** Works the cached total out again from the events, so a total that was missed once is right after the next award. */
async function refreshTotal(d1: RewardsD1, userId: number): Promise<void> {
  await d1
    .prepare('UPDATE eg_users SET reward_points = (SELECT COALESCE(SUM(reward_points), 0) FROM eg_audit_log WHERE actor_id = ?1 AND reward_points IS NOT NULL) WHERE id = ?1')
    .bind(userId)
    .run()
}

/** All points the user has ever earned, from the cache (one row read). */
export async function totalPoints(d1: RewardsD1, userId: number): Promise<number> {
  const [row] = await all<{ points: number }>(d1, 'SELECT reward_points AS points FROM eg_users WHERE id = ?1', userId)
  return Number(row?.points ?? 0)
}

/** Points earned from `fromDay` up to and including `toDay`. */
export async function pointsBetween(d1: RewardsD1, userId: number, fromDay: string, toDay: string): Promise<number> {
  const [row] = await all<{ points: number }>(d1, `SELECT COALESCE(SUM(points), 0) AS points FROM ${REWARD_EVENTS} WHERE user_id = ?1 AND day BETWEEN ?2 AND ?3`, userId, fromDay, toDay)
  return Number(row?.points ?? 0)
}

/** The days from `fromDay` on with at least one event, oldest first. Events whose action is in `except` are left out. */
export async function activeDays(d1: RewardsD1, userId: number, fromDay: string, except: readonly string[] = []): Promise<string[]> {
  const rows = await all<{ day: string }>(
    d1,
    `SELECT DISTINCT day FROM ${REWARD_EVENTS} WHERE user_id = ?1 AND day >= ?2 AND action NOT IN (SELECT value FROM json_each(?3)) ORDER BY day`,
    userId, fromDay, JSON.stringify(except),
  )
  return rows.map((row) => String(row.day))
}

export type RewardRow = { id: number; action: string; itemId: string; points: number }

const toRow = (row: { id: number; action: string; item_id: string; points: number }): RewardRow => ({ id: Number(row.id), action: String(row.action), itemId: String(row.item_id), points: Number(row.points) })

/** The user's newest event id, 0 for none. The browser asks for what came after it. */
export async function lastEventId(d1: RewardsD1, userId: number): Promise<number> {
  const [row] = await all<{ id: number | null }>(d1, `SELECT MAX(id) AS id FROM ${REWARD_EVENTS} WHERE user_id = ?1`, userId)
  return Number(row?.id ?? 0)
}

/** Events recorded after `afterId`, oldest first, at most 20. */
export async function eventsAfter(d1: RewardsD1, userId: number, afterId: number): Promise<RewardRow[]> {
  return (await all<Parameters<typeof toRow>[0]>(d1, `SELECT id, action, item_id, points FROM ${REWARD_EVENTS} WHERE user_id = ?1 AND id > ?2 ORDER BY id LIMIT 20`, userId, afterId)).map(toRow)
}

/** The user's events with one of these actions from `fromDay` on, oldest first. */
export async function recentEvents(d1: RewardsD1, userId: number, fromDay: string, actions: readonly string[]): Promise<RewardRow[]> {
  const rows = await all<Parameters<typeof toRow>[0]>(
    d1,
    `SELECT id, action, item_id, points FROM ${REWARD_EVENTS} WHERE user_id = ?1 AND day >= ?2 AND action IN (SELECT value FROM json_each(?3)) ORDER BY id`,
    userId, fromDay, JSON.stringify(actions),
  )
  return rows.map(toRow)
}

/** How many different items each action was done to, in the events after `afterId`. */
export async function actionCounts(d1: RewardsD1, userId: number, afterId: number): Promise<Map<string, number>> {
  const rows = await all<{ action: string; items: number }>(d1, `SELECT action, COUNT(DISTINCT item_id) AS items FROM ${REWARD_EVENTS} WHERE user_id = ?1 AND id > ?2 GROUP BY action`, userId, afterId)
  return new Map(rows.map((row) => [String(row.action), Number(row.items)]))
}
