/** Site-owner levels (63aq). Worked out from the points total, so nothing is stored. Pure, safe in the browser. */

import type { UiStringKey } from '@/features/uiStrings/keys'

export const LEVELS = [
  { at: 0, name: 'rewards.level.spark' },
  { at: 100, name: 'rewards.level.builder' },
  { at: 300, name: 'rewards.level.maker' },
  { at: 600, name: 'rewards.level.launcher' },
  { at: 1000, name: 'rewards.level.grower' },
  { at: 1750, name: 'rewards.level.automator' },
  { at: 3000, name: 'rewards.level.legend' },
] as const satisfies readonly { at: number; name: UiStringKey }[]

export type Level = {
  /** 1 and up. */
  level: number
  name: UiStringKey
  /** Points at which this level starts. */
  at: number
  /** Null at the top level. */
  next: { level: number; name: UiStringKey; at: number } | null
}

export function levelOf(points: number): Level {
  let index = 0
  while (index + 1 < LEVELS.length && points >= LEVELS[index + 1]!.at) index++
  const next = LEVELS[index + 1]
  return { level: index + 1, ...LEVELS[index]!, next: next ? { level: index + 2, ...next } : null }
}

/** The name of level `number`, or undefined when there is none. */
export const levelName = (number: number): UiStringKey | undefined => LEVELS[number - 1]?.name
