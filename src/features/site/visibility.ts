import { shareInflight } from '@/lib/shareInflight'

import { STAGING_NOINDEX, isStaging } from './staging'

/**
 * Task 55: Live or Staging status and the "hide from search engines" switch.
 *
 * Staging comes from the host environment (SITE_ENV=staging) and is never stored. The hide switch is the saved
 * Site Settings value `seo.siteIndexable` (off means hidden), so a live site can be hidden during a relaunch.
 * A copied live database carries the switch with it, which fails safe: the copy is hidden, not exposed.
 * A failed read keeps the environment rule only, so a database hiccup never hides a live site by accident.
 */

export const HIDDEN_NOINDEX = STAGING_NOINDEX
export const HIDDEN_ROBOTS_TXT = 'User-agent: *\nDisallow: /\n'

export type SiteStatus = {
  kind: 'staging' | 'live-hidden' | 'live'
  hidden: boolean
  label: string
  summary: string
}

/** Pure: what the site is and what search engines see. */
export function siteStatus(staging: boolean, hideSwitch: boolean): SiteStatus {
  if (staging) {
    return {
      kind: 'staging',
      hidden: true,
      label: 'Staging',
      summary: 'This is a staging site. Search engines are told to stay away and the host setting cannot be changed here.',
    }
  }
  if (hideSwitch) {
    return {
      kind: 'live-hidden',
      hidden: true,
      label: 'Live, hidden from search engines',
      summary: 'Search engines are told not to index this site (header, page tag and robots.txt), and sitemap pings are off.',
    }
  }
  return { kind: 'live', hidden: false, label: 'Live', summary: 'Search engines can find and index this site.' }
}

const CACHE_TTL_MS = 60_000
let cached: { at: number; value: boolean } | null = null

async function getD1(): Promise<D1Database | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const context = await getCloudflareContext({ async: true })
    return context?.env?.D1 ?? null
  } catch {
    return null
  }
}

async function readHideSwitchImpl(): Promise<boolean> {
  const now = Date.now()
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.value
  let value = false
  try {
    const db = await getD1()
    if (db) {
      const rows = await db.prepare('SELECT seo_site_indexable AS indexable FROM `eg_site_settings` LIMIT 1').all()
      const raw = (rows.results?.[0] as { indexable?: unknown } | undefined)?.indexable
      value = raw === 0 || raw === false
    }
  } catch {
    // Keep the environment rule only.
  }
  cached = { at: now, value }
  return value
}

/** True when the saved switch hides the site. Cached a minute per isolate, concurrent callers share one read. */
export const readHideSwitch: () => Promise<boolean> = shareInflight(readHideSwitchImpl)

/** Drops this isolate's copy so a save takes effect at once. */
export function invalidateHideSwitchCache(): void {
  cached = null
}

/** True on a staging site, or on a live site with the switch on. */
export async function isSiteHidden(): Promise<boolean> {
  if (isStaging()) return true
  return readHideSwitch()
}

export async function currentSiteStatus(): Promise<SiteStatus> {
  return siteStatus(isStaging(), await readHideSwitch())
}
