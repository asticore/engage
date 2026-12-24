/**
 * The one gate for the game layer: "is it on for this person?". Every screen, award and nudge asks it on the server.
 * The site switch and allowed roles are in `eg_engage_meta` under `rewards_settings`, a person's own opt-out under
 * `rewards_off:<user id>`. When a setting cannot be read the answer is no.
 */

import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'
import { getMeta, setMeta } from '@/features/updates/state'

import { logOwnSwitch, logSettingsChange, siteToday } from './breaks'
import { cleanRewardsSettings, DEFAULT_REWARDS_SETTINGS, rewardsAllowed, type RewardsSettings } from './settings'

const KEY = 'rewards_settings'
const offKey = (userId: number): string => `rewards_off:${userId}`

/** The site setting. Never saved: the defaults. Throws when the database cannot be read or the value is damaged. */
export async function readRewardsSettings(): Promise<RewardsSettings> {
  const stored = await getMeta(await resolveD1Binding(), KEY)
  if (stored === null) return DEFAULT_REWARDS_SETTINGS
  const settings = cleanRewardsSettings(stored)
  if (!settings) throw new Error('The saved rewards setting is damaged.')
  return settings
}

export async function saveRewardsSettings(settings: RewardsSettings): Promise<void> {
  const db = await resolveD1Binding()
  const before = await readRewardsSettings().catch((): RewardsSettings => ({ on: false, roles: [], board: false }))
  await logSettingsChange(db, before, settings, await siteToday())
  await setMeta(db, KEY, JSON.stringify(settings))
}

/**
 * True when points, streaks and the rest are on for this signed-in person: site switch, then role, then their own
 * choice. Pass the session user (with `customRoleSlug` attached). Requests made with an API key have no person
 * behind them: do not ask for those, they earn nothing.
 */
export async function rewardsOn(user: LockUser): Promise<boolean> {
  return (await ownRewardsChoice(user))?.on ?? false
}

/** For My preferences: null when the site or the role keeps this person out, else their own choice. */
export async function ownRewardsChoice(user: LockUser): Promise<{ on: boolean } | null> {
  try {
    if (!user?.id || !rewardsAllowed(await readRewardsSettings(), user)) return null
    return { on: (await getMeta(await resolveD1Binding(), offKey(user.id))) !== '1' }
  } catch {
    return null
  }
}

/** The person's own switch in My preferences. Time spent off counts as a pause for the streak. */
export async function setOwnRewards(userId: number, on: boolean): Promise<void> {
  const db = await resolveD1Binding()
  await logOwnSwitch(db, userId, on, await siteToday())
  await setMeta(db, offKey(userId), on ? '0' : '1')
}
