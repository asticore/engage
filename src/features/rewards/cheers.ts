/**
 * One person's celebrations, kept in `eg_engage_meta`: `rewards_cheers:<user id>` is their choice in My preferences
 * ('0' off, 'milestones', anything else or nothing: all), `rewards_seen:<user id>` the newest event already celebrated. Both are deleted by a privacy erasure.
 */

import { getMeta, setMeta } from '@/features/updates/state'

import { LATE_CHEERS, newestPerAction, type CelebrateLevel, type Cheer } from './milestones'
import { lastEventId, recentEvents, type RewardsD1 } from './store'

const onKey = (userId: number): string => `rewards_cheers:${userId}`
const seenKey = (userId: number): string => `rewards_seen:${userId}`

/** Older milestones are no longer news. */
const FRESH_DAYS = 14

const levelOf = (stored: string | null | undefined): CelebrateLevel => (stored === '0' ? 'off' : stored === 'milestones' ? 'milestones' : 'all')

export const cheerLevel = async (db: D1Database, userId: number): Promise<CelebrateLevel> => levelOf(await getMeta(db, onKey(userId)))

/** Coming back from off starts from now: nothing from that time is celebrated later. */
export async function setCheerLevel(db: D1Database, userId: number, level: CelebrateLevel): Promise<void> {
  if (level !== 'off' && (await cheerLevel(db, userId)) === 'off') await markSeen(db, userId, await lastEventId(db as unknown as RewardsD1, userId))
  await setMeta(db, onKey(userId), level === 'off' ? '0' : level === 'milestones' ? 'milestones' : '1')
}

export async function markSeen(db: D1Database, userId: number, eventId: number): Promise<void> {
  if (eventId > Number((await getMeta(db, seenKey(userId))) ?? 0)) await setMeta(db, seenKey(userId), String(eventId))
}

/** The person's level, and the milestones they have not seen yet, oldest first. None when celebrations are off. */
export async function waitingCheers(db: D1Database, userId: number, now: Date = new Date()): Promise<{ level: CelebrateLevel; cheers: Cheer[] }> {
  const from = new Date(now.getTime() - FRESH_DAYS * 86_400_000).toISOString().slice(0, 10)
  const [meta, events] = await Promise.all([
    db.prepare('SELECT key, value FROM eg_engage_meta WHERE key IN (?1, ?2)').bind(onKey(userId), seenKey(userId)).all<{ key: string; value: string }>(),
    recentEvents(db as unknown as RewardsD1, userId, from, LATE_CHEERS),
  ])
  const values = new Map((meta.results ?? []).map((row) => [row.key, row.value]))
  const level = levelOf(values.get(onKey(userId)))
  if (level === 'off') return { level, cheers: [] }
  const seen = Number(values.get(seenKey(userId)) ?? 0)
  return { level, cheers: newestPerAction(events.filter((event) => event.id > seen)) }
}
