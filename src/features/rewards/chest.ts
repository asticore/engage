/**
 * The reward chest (63at): finishing a site-path stage or the weekly goals opens it once. The reward is cosmetic or a
 * helpful extra, never a paid feature. It is recorded as one `chest.open` reward event whose item says what came out:
 * `<kind>:<value>:<what opened it>`. Themes and pause weeks are kept by ./inventory.ts.
 */

import { ADMIN_THEMES, type AdminTheme } from './catalogue'
import { addPause, grantUnlock, readInventory } from './inventory'
import type { RewardAction } from './rewardActions'
import { recordReward, type RewardsD1 } from './store'

/** Awards that open a chest the first time they are recorded. */
export const CHEST_SOURCES: readonly RewardAction[] = ['stage.finish', 'goals.finish']

const POINTS = [25, 50] as const

export type ChestReward = { kind: 'points'; points: number } | { kind: 'pause' } | { kind: 'theme'; theme: AdminTheme }

const pick = <T>(list: readonly T[], roll: number): T => list[Math.min(list.length - 1, Math.floor(roll * list.length))]!

/** Half points, then themes the person does not have yet, then a pause week. `random` returns 0 up to 1. */
export function pickChest(owned: readonly string[], random: () => number = Math.random): ChestReward {
  const themes = ADMIN_THEMES.filter((theme) => !owned.includes(`theme:${theme}`))
  const roll = random()
  if (roll < 0.5) return { kind: 'points', points: pick(POINTS, random()) }
  if (roll < 0.8 && themes.length > 0) return { kind: 'theme', theme: pick(themes, random()) }
  return { kind: 'pause' }
}

/** Opens one chest. The caller makes sure it is asked once per source: it does so only for a newly recorded source. */
export async function openChest(db: D1Database, userId: number, source: string, day: string, random: () => number = Math.random): Promise<void> {
  const reward = pickChest((await readInventory(db, userId)).unlocks, random)
  const value = reward.kind === 'points' ? reward.points : reward.kind === 'theme' ? reward.theme : 1
  if (reward.kind === 'theme') await grantUnlock(db, userId, `theme:${reward.theme}`)
  if (reward.kind === 'pause') await addPause(db, userId)
  await recordReward(db as unknown as RewardsD1, { userId, action: 'chest.open', itemId: `${reward.kind}:${value}:${source}`, points: reward.kind === 'points' ? reward.points : 0, day })
}
