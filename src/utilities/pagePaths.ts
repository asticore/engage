import { cache } from 'react'

import type { Page } from '@/engage-types'
import { getEngine } from '@/lib/engine'
import { memoByEpoch } from '@/features/speed/renderMemo'
import { PAGES_DOC_KEY, cachedDataDoc, hostDocKey, readDataDoc, writeDataDoc } from '@/features/speed/siteDoc'
import { requestHost } from '@/features/domains/request'
import { availableOnHost, pickForHost } from '@/features/domains/scope'

const MAX_DEPTH = 8

export type ResolvedPage = { page: Page; path: string[]; ancestors: Page[] }

/**
 * Pages can be nested (parent -> child -> grandchild) so a page's URL isn't
 * just its own slug. Rather than caching a computed full-path column (which
 * would need cascading updates whenever an ancestor's slug changes), we fetch
 * every published page once per request and walk each one's parent chain in
 * memory - simple and correct for a site of this size.
 *
 * Domains (features/domains): only the pages this request's domain can show take part. Of pages that share an address,
 * the one scoped to this domain wins over the shared one (pickForHost), and a page whose parent is scoped to another
 * domain has no address here. With no registered host nothing is narrowed.
 *
 * Memoised per request because a single page render asks for this three times
 * over - the root layout builds the nav from it, generateMetadata resolves the
 * path, then the page itself resolves the same path again. Uncached that is
 * three full scans of the pages table, and on Workers each one is its own D1
 * round trip.
 */
export const getAllResolvedPages = cache(async (): Promise<ResolvedPage[]> => loadResolvedPages(await requestHost(), true))

/**
 * Every published page with its path, whatever domain it is scoped to, one entry per document. Menus use it to find the
 * page a link points at when that page is not on this domain (layout.tsx), and the metadata builder uses it to see which
 * domains serve their own version of an address.
 */
export const getAllResolvedPagesAnyDomain = cache(async (): Promise<ResolvedPage[]> => loadResolvedPages(null, false))

/**
 * Every published page row, read once per request and shared by both resolved lists above. Both lists walk the same
 * rows (they differ only in which domain they keep), so the second list costs no extra read.
 */
const publishedPageRows = cache(async (): Promise<Page[]> =>
  memoByEpoch('published-page-rows', async () => {
    // One R2 read (features/speed/siteDoc.ts), dropped on publish and Clear cache. Published pages are the same for every
    // visitor, so signed-in members and admins share it too: otherwise each portal page rebuilt every page from about
    // 100 block-table reads. Who may open a page is decided elsewhere (visibility gate), never by this list.
    const stored = await readDataDoc<Page[]>(PAGES_DOC_KEY, Array.isArray)
    if (stored) return stored
    const engine = await getEngine()
    const { docs } = await engine.find({
      collection: 'pages',
      where: { _status: { equals: 'published' } },
      limit: 0,
      depth: 0,
    })
    await writeDataDoc(PAGES_DOC_KEY, docs)
    return docs as unknown as Page[]
  }),
)

async function loadResolvedPages(host: string | null, narrow: boolean): Promise<ResolvedPage[]> {
  const rows = await publishedPageRows()

  const byId = new Map<string, Page>()
  rows.forEach((doc) => byId.set(String(doc.id), doc))
  const onThisDomain = (page: Page) => !narrow || availableOnHost((page as { availableDomains?: unknown }).availableDomains, host)

  const resolve = (page: Page): ResolvedPage | null => {
    const path: string[] = []
    const ancestors: Page[] = []
    let current: Page | undefined = page
    let guard = 0

    while (current && guard < MAX_DEPTH) {
      path.unshift(current.slug)
      if (current.id !== page.id) ancestors.unshift(current)
      const parentId = current.parent ? (typeof current.parent === 'object' ? current.parent.id : current.parent) : null
      const next: Page | undefined = parentId ? byId.get(String(parentId)) : undefined
      // A parent that exists but is not on this domain leaves the page without an address here.
      if (next && !onThisDomain(next)) return null
      current = next
      guard += 1
    }

    return { page, path, ancestors }
  }

  const byAddress = new Map<string, ResolvedPage[]>()
  for (const doc of rows) {
    if (!onThisDomain(doc)) continue
    const entry = resolve(doc)
    if (!entry) continue
    const key = entry.path.join('/')
    byAddress.set(key, [...(byAddress.get(key) ?? []), entry])
  }

  if (!narrow) return [...byAddress.values()].flat()
  const out: ResolvedPage[] = []
  for (const group of byAddress.values()) {
    const picked = pickForHost(group, host, (entry) => (entry.page as { availableDomains?: unknown }).availableDomains)
    if (picked) out.push(picked)
  }
  return out
}

export const findPageByPath = async (segments: string[]): Promise<ResolvedPage | null> => {
  const all = await getAllResolvedPages()
  const wanted = segments.join('/')
  return all.find((entry) => entry.path.join('/') === wanted) || null
}

/** The homepage this request's domain serves: its own homepage, else the shared one. Null when none is on this domain. */
// Memoised per request: generateMetadata and the page both ask for it.
export const getHomepage = cache(async (): Promise<Page | null> => {
  const host = await requestHost()
  // Anonymous visitors: one R2 read of this host's homepage (features/speed/siteDoc.ts), dropped on publish and Clear cache.
  const stored = await cachedDataDoc<{ page: Page | null }>(
    hostDocKey('homepage', host),
    (doc) => Boolean(doc) && typeof doc === 'object' && doc.page !== null && typeof doc.page === 'object',
    async () => {
      const engine = await getEngine()
      const { docs } = await engine.find({
        collection: 'pages',
        where: { and: [{ isHomepage: { equals: true } }, { _status: { equals: 'published' } }] },
        limit: 0,
        depth: 2,
      })
      return { page: pickForHost(docs as unknown as Page[], host, (page) => (page as { availableDomains?: unknown }).availableDomains) }
    },
  )
  return stored.page
})
