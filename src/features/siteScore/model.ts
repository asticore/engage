/**
 * The site score: one number from 0 to 100, worked out from facts the platform already stores. Pure, safe in the browser.
 * Facts are gathered in ./facts.ts, the result is saved and read in ./store.ts.
 */

import { addDays } from '@/features/calendar/model'

export const SCORE_PARTS = ['seo', 'links', 'speed', 'security', 'health', 'alt', 'freshness', 'automations'] as const
export type ScorePart = (typeof SCORE_PARTS)[number]

/** How many of the 100 points each part is worth. */
export const PART_WEIGHT: Record<ScorePart, number> = {
  seo: 20, speed: 15, security: 15, links: 10, health: 10, alt: 10, freshness: 10, automations: 10,
}

/**
 * What was found for one part. `share` is how much of its points it earns, 0 to 1. `count` is the items still open.
 * `unchecked`: the check that fills this part has never run. It earns nothing, so running the check raises the score.
 * Null: the part does not apply (its feature is off, or there is nothing to look at) and its points go to the others.
 */
export type PartFact = { share: number; count: number; path: string } | 'unchecked' | null
export type ScoreFacts = Record<ScorePart, PartFact>

/** One part of the score that is not perfect. */
export type ScoreGap = {
  key: ScorePart
  /** Points lost here, a whole number of at least 1. */
  lost: number
  /** Items still open, for example 12 images without alt text. 0: this was never checked, so the step is to run the check. */
  count: number
  /** Admin path of the place to fix it, without the admin root: `/seo`. */
  path: string
}

export type ScoreReading = { day: string; score: number }

export type SiteScore = {
  score: number
  /** Largest loss first. */
  gaps: ScoreGap[]
  /** Parts that earn all their points. */
  good: ScorePart[]
  /** ISO time. */
  measuredAt: string
  /** One reading a day, oldest first, today included. */
  history: ScoreReading[]
}

/** Where the check for a part that never ran is started. */
const CHECK_PATH: Partial<Record<ScorePart, string>> = { seo: '/seo', links: '/seo', speed: '/settings/site#speed' }

export function scoreFrom(facts: ScoreFacts): Pick<SiteScore, 'score' | 'gaps' | 'good'> {
  const parts = SCORE_PARTS.filter((key) => facts[key] !== null)
  const total = parts.reduce((sum, key) => sum + PART_WEIGHT[key], 0)
  const gaps: ScoreGap[] = []
  const good: ScorePart[] = []
  for (const key of parts) {
    const fact = facts[key]
    const { share, count, path } = fact === 'unchecked' || fact === null ? { share: 0, count: 0, path: CHECK_PATH[key] ?? '' } : fact
    if (share >= 1) good.push(key)
    else gaps.push({ key, lost: Math.max(1, Math.round((100 * PART_WEIGHT[key] * (1 - Math.max(0, share))) / total)), count, path })
  }
  gaps.sort((a, b) => b.lost - a.lost)
  return { score: Math.max(0, 100 - gaps.reduce((sum, gap) => sum + gap.lost, 0)), gaps, good }
}

const HISTORY_DAYS = 366

export const addReading = (history: ScoreReading[], reading: ScoreReading): ScoreReading[] =>
  [...history.filter((r) => r.day < reading.day), reading].slice(-HISTORY_DAYS)

/** The score `days` days before `today`, or the last one before that. Null when the history does not go back that far. */
export function scoreDaysAgo(history: ScoreReading[], days: number, today: string): number | null {
  const day = addDays(today, -days)
  return history.filter((r) => r.day <= day).at(-1)?.score ?? null
}

/** The parts someone who is not an admin can fix, and the collection they need to be able to update. */
const EDITOR_PARTS: Partial<Record<ScorePart, string>> = { alt: 'media', freshness: 'pages' }

export type ScoreViewer = { isAdmin: boolean; can: unknown }

export const canFixPart = (viewer: ScoreViewer, key: ScorePart): boolean => {
  if (viewer.isAdmin) return true
  const collection = EDITOR_PARTS[key]
  return collection !== undefined && (viewer.can as (resource: string, action: 'update') => boolean)(collection, 'update')
}

/** Who sees the score: admins, and people who can fix at least one part of it. */
export const canSeeScore = (viewer: ScoreViewer): boolean => SCORE_PARTS.some((key) => canFixPart(viewer, key))
