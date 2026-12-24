import { cache } from 'react'

import { resolveD1Binding } from '@/cms/db/connect'
import type { Engine } from '@/engine'
import { siteToday } from '@/features/rewards/breaks'
import { getMeta, setMeta } from '@/features/updates/state'

import { gatherScoreFacts } from './facts'
import { addReading, scoreFrom, type SiteScore } from './model'

/** The saved score, in `eg_engage_meta`. It belongs to the site, not to the game layer, so the rewards switch does not hide it. */
const KEY = 'site_score'

const HOUR_MS = 3_600_000

/**
 * The last saved score, or null when nothing was measured yet or it cannot be read. One read, no crawl, no signed-in
 * person needed.
 */
export const loadSiteScore = cache(async (): Promise<SiteScore | null> => {
  try {
    const stored = await getMeta(await resolveD1Binding(), KEY)
    return stored === null ? null : (JSON.parse(stored) as SiteScore)
  } catch (error) {
    console.error('Could not read the site score:', error)
    return null
  }
})

export const isOlderThan = (score: SiteScore | null, hours: number, now: Date): boolean =>
  !score || now.getTime() - Date.parse(score.measuredAt) >= hours * HOUR_MS

/** Works the score out from the stored facts and saves it with today's reading. Throws when a fact cannot be read. */
export async function refreshSiteScore(engine: Engine, now: Date = new Date()): Promise<SiteScore> {
  const db = await resolveD1Binding()
  const [facts, before, day] = await Promise.all([gatherScoreFacts(engine, db, now), loadSiteScore(), siteToday(now)])
  const result = scoreFrom(facts)
  const score: SiteScore = { ...result, measuredAt: now.toISOString(), history: addReading(before?.history ?? [], { day, score: result.score }) }
  await setMeta(db, KEY, JSON.stringify(score))
  return score
}
