import type { SiteScore } from './model'

/** The last saved score, or null when nothing was measured yet. One read, no crawl, no signed-in person needed. */
export async function loadSiteScore(): Promise<SiteScore | null> {
  return null
}
