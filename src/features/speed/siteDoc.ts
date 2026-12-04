import type { SiteSnapshot } from './siteSnapshot'
import { SNAPSHOT_PREFIX, readSnapshotBucket, type SnapshotBucket } from './pageSnapshot'

/**
 * The site-wide snapshot document: site settings, header, footer and shop settings as one JSON
 * object in R2, read with one lookup instead of four database reads on every uncached page.
 *
 * It lives under the page snapshot prefix, so "Clear cache now", publish (purge.ts) and the backup
 * skip rules already cover it. Saving one of its four globals deletes it (see SITE_DOC_SLUGS and
 * the hook in localapi/registry.ts). A copy older than MAX_AGE_SECONDS is ignored, so a missed
 * invalidation or a render that raced a save can never keep old content for long.
 * Every failure falls back to the database reads.
 */
export const SITE_DOC_KEY = `${SNAPSHOT_PREFIX}data/site.json`
export const SITE_DOC_SLUGS = new Set(['site-settings', 'header', 'footer', 'shop-settings'])
export const SITE_DOC_MAX_AGE_SECONDS = 600
const FORMAT = 1

type Stored = { f: number; at: number; doc: SiteSnapshot }

async function bucket(): Promise<SnapshotBucket | undefined> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { env } = await getCloudflareContext({ async: true })
    return readSnapshotBucket(env)
  } catch {
    return undefined
  }
}

export async function readSiteDoc(now = Math.floor(Date.now() / 1000)): Promise<SiteSnapshot | null> {
  try {
    const r2 = await bucket()
    const object = r2 && (await r2.get(SITE_DOC_KEY))
    if (!object) return null
    const stored = JSON.parse(await object.text()) as Stored
    if (stored.f !== FORMAT || !stored.doc?.settings || now - stored.at > SITE_DOC_MAX_AGE_SECONDS) return null
    return stored.doc
  } catch {
    return null
  }
}

export async function writeSiteDoc(doc: SiteSnapshot, now = Math.floor(Date.now() / 1000)): Promise<void> {
  try {
    const r2 = await bucket()
    if (!r2 || !doc.settings) return
    const stored: Stored = { f: FORMAT, at: now, doc }
    await r2.put(SITE_DOC_KEY, JSON.stringify(stored), { httpMetadata: { contentType: 'application/json' } })
  } catch {
    // Never fail a render over a copy.
  }
}

export async function deleteSiteDoc(): Promise<void> {
  try {
    const r2 = await bucket()
    if (r2) await r2.delete(SITE_DOC_KEY)
  } catch {
    // The age limit catches it.
  }
}
