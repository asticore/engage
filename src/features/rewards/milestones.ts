/** Which awards are milestones, and what the celebration says. Pure, safe in the browser. */

import type { UiStringKey } from '@/features/uiStrings/keys'

import type { Award } from './award'
import { levelOf } from './levels'
import type { RewardAction } from './rewardActions'
import type { Streak } from './streak'

/** How much a person wants celebrated (My preferences). `all` adds the small moments, such as points flying to the counter. */
export const CELEBRATE_LEVELS = ['all', 'milestones', 'off'] as const
export type CelebrateLevel = (typeof CELEBRATE_LEVELS)[number]

export const isCelebrateLevel = (value: unknown): value is CelebrateLevel => (CELEBRATE_LEVELS as readonly unknown[]).includes(value)

/** An award to celebrate. `id` is its event id. */
export type Cheer = { id: number; action: string; itemId: string }

const CHEERS: Partial<Record<RewardAction, UiStringKey>> = {
  'page.publish': 'rewards.cheer.page',
  'sale.first': 'rewards.cheer.sale',
  'streak.reach': 'rewards.cheer.streak',
  'stage.finish': 'rewards.cheer.stage',
  'score.reach': 'rewards.cheer.score',
  'level.reach': 'rewards.level.reached',
}

/** Celebrated on the next visit when the person was not there to see them. "Your page is live" is only news right away. */
export const LATE_CHEERS: readonly RewardAction[] = ['sale.first', 'streak.reach', 'stage.finish', 'score.reach', 'chest.open', 'level.reach']

const CHESTS: Record<string, UiStringKey> = { points: 'rewards.cheer.chestPoints', pause: 'rewards.cheer.chestPause', theme: 'rewards.cheer.chestTheme' }

/** The UI string for a milestone, or undefined when the award is not one. A chest's item starts with what came out. */
export function cheerKey(action: string, itemId = ''): UiStringKey | undefined {
  if (action === 'chest.open') return CHESTS[itemId.split(':')[0]!]
  return Object.hasOwn(CHEERS, action) ? CHEERS[action as RewardAction] : undefined
}

/** The number a milestone stands for: `weeks:12:2026-12-21` is 12, `score:80` is 80, `stage:2` is 2. */
export const cheerCount = (itemId: string): number => Number(/:(\d+)/.exec(itemId)?.[1] ?? 0)

const STREAK_WEEKS = [4, 12, 26, 52]
const SCORE_MARKS = [80, 90]

/** The award for a streak that reached a mark this week. The week is part of the item, so a new streak celebrates again. */
export const streakAwards = (streak: Streak, week: string): Award[] =>
  streak.status === 'done' && STREAK_WEEKS.includes(streak.weeks) ? [{ action: 'streak.reach', itemId: `weeks:${streak.weeks}:${week}` }] : []

/** The awards for a site score of 0 to 100. Each mark is celebrated once ever, so a score that goes up and down stays quiet. */
export const scoreAwards = (score: number): Award[] => SCORE_MARKS.filter((mark) => score >= mark).map((mark) => ({ action: 'score.reach', itemId: `score:${mark}` }))

/** The award for the level these points stand for. Level 1 is where everyone starts, so it is not celebrated. */
export const levelAwards = (points: number): Award[] => {
  const { level } = levelOf(points)
  return level > 1 ? [{ action: 'level.reach', itemId: `level:${level}` }] : []
}

/** One celebration per kind, the newest, in the order they happened. */
export const newestPerAction = (cheers: Cheer[]): Cheer[] => [...new Map(cheers.map((cheer) => [cheer.action, cheer])).values()].sort((a, b) => a.id - b.id)
