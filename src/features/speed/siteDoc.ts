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

type Stored<T> = { f: number; at: number; doc: T }

/** A named document under the snapshot prefix (the published page list uses 'pages'). */
export const dataDocKey = (name: string): string => `${SNAPSHOT_PREFIX}data/${name}.json`
export const PAGES_DOC_KEY = dataDocKey('pages')

async function bucket(): Promise<SnapshotBucket | undefined> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { env } = await getCloudflareContext({ async: true })
    return readSnapshotBucket(env)
  } catch {
    return undefined
  }
}

export async function readDataDoc<T>(key: string, valid: (doc: T) => boolean, now = Math.floor(Date.now() / 1000)): Promise<T | null> {
  try {
    const r2 = await bucket()
    const object = r2 && (await r2.get(key))
    if (!object) return null
    const stored = JSON.parse(await object.text()) as Stored<T>
    if (stored.f !== FORMAT || !valid(stored.doc) || now - stored.at > SITE_DOC_MAX_AGE_SECONDS) return null
    return stored.doc
  } catch {
    return null
  }
}

export async function writeDataDoc<T>(key: string, doc: T, now = Math.floor(Date.now() / 1000)): Promise<void> {
  try {
    const r2 = await bucket()
    if (!r2) return
    const stored: Stored<T> = { f: FORMAT, at: now, doc }
    await r2.put(key, JSON.stringify(stored), { httpMetadata: { contentType: 'application/json' } })
  } catch {
    // Never fail a render over a copy.
  }
}

export const readSiteDoc = (now?: number): Promise<SiteSnapshot | null> => readDataDoc<SiteSnapshot>(SITE_DOC_KEY, (doc) => Boolean(doc?.settings), now)

export const writeSiteDoc = (doc: SiteSnapshot, now?: number): Promise<void> => (doc.settings ? writeDataDoc(SITE_DOC_KEY, doc, now) : Promise.resolve())

export async function deleteSiteDoc(): Promise<void> {
  try {
    const r2 = await bucket()
    if (r2) await r2.delete(SITE_DOC_KEY)
  } catch {
    // The age limit catches it.
  }
}
