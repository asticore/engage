/**
 * What pauses a streak, kept in `eg_engage_meta`: `rewards_settings_log` (changes of the site switch and roles),
 * `rewards_breaks:<user id>` (holidays and the times the person switched rewards off) and `rewards_streak:<user id>`
 * (the settled weeks). The two personal keys are deleted by a privacy erasure (features/privacy/erase.ts).
 */

import { dayKeyIn } from '@/features/calendar/model'
import { loadSiteDetails } from '@/features/site/details'
import { getMeta, setMeta } from '@/features/updates/state'

import type { RewardsSettings } from './settings'
import type { SettingsLog, StreakBreaks, StreakState } from './streak'

const LOG_KEY = 'rewards_settings_log'
const LOG_MAX = 50
const breaksKey = (userId: number): string => `rewards_breaks:${userId}`
const stateKey = (userId: number): string => `rewards_streak:${userId}`

const parse = <T>(text: string | null | undefined, fallback: T): T => (text ? (JSON.parse(text) as T) : fallback)

/** Today's date in the site's time zone. */
export async function siteToday(now: Date = new Date()): Promise<string> {
  return dayKeyIn(now.toISOString(), (await loadSiteDetails()).timezone)
}

export type StreakData = { log: SettingsLog; breaks: StreakBreaks; state: StreakState | null }

/** Everything saved for one person's streak, in one read. */
export async function readStreakData(db: D1Database, userId: number): Promise<StreakData> {
  const { results } = await db.prepare('SELECT key, value FROM eg_engage_meta WHERE key IN (?1, ?2, ?3)').bind(LOG_KEY, breaksKey(userId), stateKey(userId)).all<{ key: string; value: string }>()
  const values = new Map((results ?? []).map((row) => [row.key, row.value]))
  return {
    log: parse<SettingsLog>(values.get(LOG_KEY), []),
    breaks: parse<StreakBreaks>(values.get(breaksKey(userId)), { holidays: [], off: [] }),
    state: parse<StreakState | null>(values.get(stateKey(userId)), null),
  }
}

export const saveBreaks = (db: D1Database, userId: number, breaks: StreakBreaks): Promise<void> => setMeta(db, breaksKey(userId), JSON.stringify(breaks))
export const saveState = (db: D1Database, userId: number, state: StreakState): Promise<void> => setMeta(db, stateKey(userId), JSON.stringify(state))

/** Remembers when the site switch or role list changed, so the time off counts as a pause. */
export async function logSettingsChange(db: D1Database, before: RewardsSettings, after: RewardsSettings, today: string): Promise<void> {
  // Only the switch and the roles pause a streak. The team board is a display choice.
  if (JSON.stringify({ on: before.on, roles: before.roles }) === JSON.stringify({ on: after.on, roles: after.roles })) return
  const log = parse<SettingsLog>(await getMeta(db, LOG_KEY), [{ from: '', settings: before }])
  const earlier = log.filter((entry) => entry.from !== today)
  await setMeta(db, LOG_KEY, JSON.stringify([...earlier, { from: today, settings: after }].slice(-LOG_MAX)))
}

/** Remembers when a person switched rewards off or on for themselves. */
export async function logOwnSwitch(db: D1Database, userId: number, on: boolean, today: string): Promise<void> {
  const breaks = parse<StreakBreaks>(await getMeta(db, breaksKey(userId)), { holidays: [], off: [] })
  const open = breaks.off.find((span) => span.until === null)
  if (on === !open) return
  const off = open ? breaks.off.map((span) => (span === open ? { ...span, until: today } : span)).filter((span) => span.from !== span.until) : [...breaks.off, { from: today, until: null }]
  await saveBreaks(db, userId, { ...breaks, off })
}
