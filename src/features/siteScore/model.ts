/**
 * The site score: one number from 0 to 100, worked out from facts the platform already stores. Pure, safe in the browser.
 * Facts are gathered in ./facts.ts, the result is saved and read in ./store.ts.
 */

export const SCORE_PARTS = ['seo', 'links', 'speed', 'security', 'health', 'alt', 'freshness', 'automations'] as const
export type ScorePart = (typeof SCORE_PARTS)[number]

/** One part of the score that is not perfect. */
export type ScoreGap = {
  key: ScorePart
  /** Points of the 100 lost here, a whole number of at least 1. */
  lost: number
  /** Items still open, for example 12 images without alt text. */
  count: number
  /** Admin path of the place to fix it, without the admin root: `/seo-audit`. */
  path: string
}

export type SiteScore = {
  score: number
  /** Largest loss first. `score` plus every `lost` is 100. */
  gaps: ScoreGap[]
  /** Parts with nothing measured yet (no audit run, no speed test). They cost no points. */
  unchecked: ScorePart[]
  /** ISO time. */
  measuredAt: string
  /** One reading a day, oldest first, today included. */
  history: { day: string; score: number }[]
}
