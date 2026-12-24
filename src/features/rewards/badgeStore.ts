/**
 * One person's badges. An earned badge is a reward event (`badge.<id>`, stored once, never removed).
 * `rewards_badges:<user id>` in `eg_engage_meta` is a copy of what the events say, so Home does not read them all; it is
 * worked out again after each award. `rewards_facts` holds site results that an admin's screen read anyway (visitors
 * from Google Analytics, the SEO audit), so badges never cause a slow request of their own.
 */

import { cache } from 'react'

import { resolveD1Binding } from '@/cms/db/connect'
import { isAdminSession, type LockUser } from '@/features/roles/locks'
import { getMeta, setMeta } from '@/features/updates/state'
import { after } from '@/features/webhooks/after'

import { BADGE_IDS, badgeAction, measureBadges, newlyEarned, visibleBadges, type Badge, type Earned, type Measures, type SiteFacts, type WorkCounts } from './badges'
import { siteToday } from './breaks'
import { rewardsOn } from './gate'
import { levelOf, type Level } from './levels'
import { weekOf } from './streak'
import { pointsBetween, recordReward, REWARD_EVENTS, totalPoints, type RewardsD1 } from './store'
import { loadStreak } from './streakStore'

const FACTS_KEY = 'rewards_facts'
const copyKey = (userId: number): string => `rewards_badges:${userId}`

type Saved = { earned: Earned; counts: WorkCounts }

function parse<T>(text: string | null | undefined): T | null {
  try {
    return text ? (JSON.parse(text) as T) : null
  } catch {
    return null
  }
}

/** Reads the events: what was earned, and on how many different items the person worked. */
async function fromEvents(db: D1Database, userId: number): Promise<Saved> {
  const { results } = await db
    .prepare(
      `SELECT CASE WHEN action IN ('page.publish', 'page.update') THEN 'pages' WHEN action IN ('post.publish', 'post.update') THEN 'posts' WHEN action = 'automation.on' THEN 'automations' ELSE action END AS name,
              COUNT(DISTINCT item_id) AS n, MIN(day) AS day
       FROM ${REWARD_EVENTS}
       WHERE user_id = ?1 AND (action IN ('page.publish', 'page.update', 'post.publish', 'post.update', 'automation.on') OR action LIKE 'badge.%')
       GROUP BY name`,
    )
    .bind(userId)
    .all<{ name: string; n: number; day: string }>()
  const rows = new Map((results ?? []).map((row) => [row.name, row]))
  const count = (name: string): number => Number(rows.get(name)?.n ?? 0)
  const earned: Earned = {}
  for (const id of BADGE_IDS) {
    const row = rows.get(badgeAction(id))
    if (row) earned[id] = String(row.day)
  }
  return { earned, counts: { pages: count('pages'), posts: count('posts'), automations: count('automations') } }
}

/** Stores what was newly reached and returns every badge. */
async function settle(db: D1Database, userId: number, saved: Saved, measures: Omit<Measures, 'counts'>): Promise<{ badges: Badge[]; earned: Earned; changed: boolean }> {
  const reached = newlyEarned(measureBadges(saved.earned, { ...measures, counts: saved.counts }))
  const earned = { ...saved.earned }
  if (reached.length > 0) {
    const day = await siteToday()
    for (const id of reached) {
      await recordReward(db as unknown as RewardsD1, { userId, action: badgeAction(id), itemId: 'badge', points: 0, day, once: true })
      earned[id] = day
    }
  }
  return { badges: measureBadges(earned, { ...measures, counts: saved.counts }), earned, changed: reached.length > 0 }
}

/** After an award: counts the person's work again and gives the badges it reached. The caller has asked the gate. */
export async function settleWorkBadges(userId: number): Promise<void> {
  const db = await resolveD1Binding()
  const saved = await fromEvents(db, userId)
  const { earned } = await settle(db, userId, saved, {})
  await setMeta(db, copyKey(userId), JSON.stringify({ earned, counts: saved.counts }))
}

/** Paid orders, counted up to the 100 that the last sales badge needs. Undefined when they cannot be read. */
async function paidOrders(db: D1Database): Promise<number | undefined> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM (SELECT 1 FROM eg_orders WHERE paid_at IS NOT NULL LIMIT 100)')
    .first<{ n: number }>()
    .catch((): null => null)
  return row ? Number(row.n) : undefined
}

/** The badges the signed-in person can see, earned ones included, or null when the game layer is off for them. */
export const loadBadges = cache(async (user: LockUser, shop: boolean): Promise<Badge[] | null> => {
  try {
    if (!user?.id || !(await rewardsOn(user))) return null
    const db = await resolveD1Binding()
    const userId = Number(user.id)
    const admin = isAdminSession(user)
    const [copy, facts, streak] = await Promise.all([getMeta(db, copyKey(userId)), admin ? getMeta(db, FACTS_KEY) : null, loadStreak(user)])
    const kept = parse<Saved>(copy)
    const saved = kept ?? (await fromEvents(db, userId))
    const orders = admin && shop && !saved.earned['orders-100'] ? await paidOrders(db) : undefined
    const { badges, earned, changed } = await settle(db, userId, saved, { weeks: streak?.longest, paidOrders: orders, facts: parse<SiteFacts>(facts) ?? undefined })
    if (changed || !kept) await setMeta(db, copyKey(userId), JSON.stringify({ earned, counts: saved.counts }))
    return visibleBadges(badges, { admin, shop })
  } catch (error) {
    console.error('Could not read the badges:', error)
    return null
  }
})

/** Keeps a site result an admin's screen has just read. Runs after the response and never throws. Visitors keep their best number. */
export function noteSiteFacts(user: unknown, facts: SiteFacts): void {
  const work = async (): Promise<void> => {
    if (!isAdminSession(user as LockUser) || !(await rewardsOn(user as LockUser))) return
    const db = await resolveD1Binding()
    const before = parse<SiteFacts>(await getMeta(db, FACTS_KEY)) ?? {}
    const next: SiteFacts = { ...before, ...facts }
    if (facts.visitors !== undefined) next.visitors = Math.max(before.visitors ?? 0, facts.visitors)
    if (JSON.stringify(next) === JSON.stringify(before)) return
    await setMeta(db, FACTS_KEY, JSON.stringify(next))
    // Given now: a perfect audit may be gone again by the next visit to Home.
    const userId = Number((user as { id?: unknown }).id)
    const saved = await fromEvents(db, userId)
    const { earned } = await settle(db, userId, saved, { facts: next })
    await setMeta(db, copyKey(userId), JSON.stringify({ earned, counts: saved.counts }))
  }
  after(
    work().catch((error: unknown): void => {
      console.error('badge progress could not be saved', error)
    }),
  )
}

/** The numbers at the top of the trophy room. The caller has asked the gate (`loadBadges` returned a list). */
export async function loadTrophyStats(user: LockUser): Promise<{ weekPoints: number; longest: number; total: number; level: Level } | null> {
  try {
    if (!user?.id) return null
    const [db, today, streak] = await Promise.all([resolveD1Binding(), siteToday(), loadStreak(user)])
    const d1 = db as unknown as RewardsD1
    const [weekPoints, total] = await Promise.all([pointsBetween(d1, Number(user.id), weekOf(today), today), totalPoints(d1, Number(user.id))])
    return { weekPoints, longest: streak?.longest ?? 0, total, level: levelOf(total) }
  } catch (error) {
    console.error('Could not read the trophy room:', error)
    return null
  }
}
