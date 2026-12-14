import { cache } from 'react'

import { getEngine } from '@/lib/engine'
import { memoByEpoch } from './renderMemo'
import { readSiteDoc, writeSiteDoc } from './siteDoc'
import type { Footer as FooterGlobal, Header as HeaderGlobal, SiteSetting } from '@/engage-types'

/**
 * The globals every public page reads, loaded once per request.
 *
 * The root layout builds the header, footer, theme and brand from these, and
 * buildMetadata reads the site settings again for every page's <head>. Each
 * read is a D1 round trip on Workers, so they are memoised per request with
 * React's cache(): a page render makes one read of each global, whatever
 * number of callers ask for it.
 *
 * Anonymous visitors also share a copy across requests on a warm Worker instance (renderMemo.ts),
 * thrown away when the cache epoch changes on publish.
 */
export type SiteSnapshot = {
  settings: SiteSetting | null
  header: HeaderGlobal | null
  footer: FooterGlobal | null
  shopSettings: Record<string, unknown> | null
}

const loadSiteSnapshot = async (): Promise<SiteSnapshot> => {
  const engine = await getEngine()
  const [settings, header, footer, shopSettings] = await Promise.all([
    engine.findGlobal({ slug: 'site-settings', depth: 1 }).catch((): null => null),
    engine.findGlobal({ slug: 'header', depth: 1 }).catch((): null => null),
    engine.findGlobal({ slug: 'footer', depth: 1 }).catch((): null => null),
    engine.findGlobal({ slug: 'shop-settings', depth: 0 }).catch((): null => null),
  ])
  return {
    settings: settings as SiteSetting | null,
    header: header as HeaderGlobal | null,
    footer: footer as FooterGlobal | null,
    shopSettings: shopSettings as Record<string, unknown> | null,
  }
}

/** Per request via cache(); across requests via memoByEpoch (anonymous visitors only, dropped on the next publish). */
export const getSiteSnapshot = cache(async (): Promise<SiteSnapshot> => {
  // A failed read gives null settings: throw so memoByEpoch keeps nothing, then read directly.
  const loadChecked = async (): Promise<SiteSnapshot> => {
    // One R2 read for every visitor, else the four reads (then stored for the next visitor). The site settings, header
    // and footer are the same for everyone, and a save of any of them drops the copy (siteDoc.ts), so signed-in members
    // and admins share it too instead of paying four database reads on every portal page.
    const stored = await readSiteDoc()
    if (stored) return stored
    const snap = await loadSiteSnapshot()
    if (!snap.settings) throw new Error('site settings unavailable')
    await writeSiteDoc(snap)
    return snap
  }
  try {
    return await memoByEpoch('site-snapshot', loadChecked)
  } catch {
    return loadSiteSnapshot()
  }
})
