/**
 * One person's celebrations, kept in `eg_engage_meta`: `rewards_cheers:<user id>` is '0' when they switched them off in My
 * preferences, `rewards_seen:<user id>` the newest event already celebrated. Both are deleted by a privacy erasure.
 */

import { getMeta, setMeta } from '@/features/updates/state'

import { LATE_CHEERS, newestPerAction, type Cheer } from './milestones'
import { lastEventId, recentEvents, type RewardsD1 } from './store'

const onKey = (userId: number): string => `rewards_cheers:${userId}`
const seenKey = (userId: number): string => `rewards_seen:${userId}`

/** Older milestones are no longer news. */
const FRESH_DAYS = 14

export const cheersOn = async (db: D1Database, userId: number): Promise<boolean> => (await getMeta(db, onKey(userId))) !== '0'

/** Switching them on again starts from now: nothing from the time they were off is celebrated later. */
export async function setCheers(db: D1Database, userId: number, on: boolean): Promise<void> {
  if (on) await markSeen(db, userId, await lastEventId(db as unknown as RewardsD1, userId))
  await setMeta(db, onKey(userId), on ? '1' : '0')
}

export async function markSeen(db: D1Database, userId: number, eventId: number): Promise<void> {
  if (eventId > Number((await getMeta(db, seenKey(userId))) ?? 0)) await setMeta(db, seenKey(userId), String(eventId))
}

/** Milestones the person has not seen yet, oldest first. Null when they switched celebrations off. */
export async function waitingCheers(db: D1Database, userId: number, now: Date = new Date()): Promise<Cheer[] | null> {
  const from = new Date(now.getTime() - FRESH_DAYS * 86_400_000).toISOString().slice(0, 10)
  const [meta, events] = await Promise.all([
    db.prepare('SELECT key, value FROM eg_engage_meta WHERE key IN (?1, ?2)').bind(onKey(userId), seenKey(userId)).all<{ key: string; value: string }>(),
    recentEvents(db as unknown as RewardsD1, userId, from, LATE_CHEERS),
  ])
  const values = new Map((meta.results ?? []).map((row) => [row.key, row.value]))
  if (values.get(onKey(userId)) === '0') return null
  const seen = Number(values.get(seenKey(userId)) ?? 0)
  return newestPerAction(events.filter((event) => event.id > seen))
}
