/**
 * Connect by site URL: reads a site's public WordPress REST API (self-hosted
 * wp-json, or WordPress.com public API) and turns posts and pages into import
 * items. The network call is passed in so tests use fixtures.
 */

import { decodeEntities } from './entities'
import { oldPathOf } from './wxr'
import { parseDate, statusFromWordPress } from './items'
import type { ImportItem, ParseResult } from './types'

export type RestFetch = (url: string) => Promise<unknown>
type WpTerm = { taxonomy?: string; name?: unknown }
type WpPost = {
  id?: number | string
  slug?: unknown
  status?: unknown
  date_gmt?: unknown
  link?: unknown
  parent?: unknown
  title?: { rendered?: unknown }
  content?: { rendered?: unknown }
  excerpt?: { rendered?: unknown }
  _embedded?: {
    'wp:term'?: WpTerm[][]
    author?: { name?: unknown }[]
    'wp:featuredmedia'?: { source_url?: unknown }[]
  }
}

const PER_PAGE = 50
const MAX_PAGES = 10

/** Normalised site root (https, no path) or null when the text is not a usable address. */
export function siteRoot(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    if (url.protocol !== 'https:') return null
    return `${url.protocol}//${url.host}`
  } catch {
    return null
  }
}

export function restBase(root: string): string {
  const host = new URL(root).hostname
  return host.endsWith('.wordpress.com') ? `https://public-api.wordpress.com/wp/v2/sites/${host}` : `${root}/wp-json/wp/v2`
}

function termNames(post: WpPost, taxonomy: 'category' | 'post_tag'): string[] {
  const groups = (post._embedded?.['wp:term'] ?? []) as WpTerm[][]
  return groups.flat().filter((term) => term?.taxonomy === taxonomy).map((term) => decodeEntities(String(term.name ?? '')).trim()).filter(Boolean)
}

function toItem(post: WpPost, type: 'post' | 'page', index: number): ImportItem {
  const author = (post._embedded?.author?.[0] ?? {}) as { name?: unknown }
  return {
    ref: `${type} ${post.id ?? index}`,
    type,
    title: decodeEntities(String(post.title?.rendered ?? '')),
    slug: String(post.slug ?? ''),
    html: String(post.content?.rendered ?? ''),
    excerpt: decodeEntities(String(post.excerpt?.rendered ?? '').replace(/<[^>]+>/g, '')).trim(),
    status: statusFromWordPress(String(post.status ?? 'publish')),
    date: parseDate(String(post.date_gmt ?? '')),
    parentSlug: null,
    categories: type === 'page' ? [] : termNames(post, 'category'),
    tags: type === 'page' ? [] : termNames(post, 'post_tag'),
    sourceId: post.id !== undefined ? String(post.id) : undefined,
    parentRef: post.parent ? String(post.parent) : undefined,
    oldPath: oldPathOf(String(post.link ?? '')),
    authorName: author.name ? String(author.name) : undefined,
    featuredImage: post._embedded?.['wp:featuredmedia']?.[0]?.source_url ? String(post._embedded?.['wp:featuredmedia']?.[0]?.source_url) : undefined,
  }
}

/** Reads all public posts and pages. Private content is not visible through this API and is counted as skipped. */
export async function readSite(rootInput: string, get: RestFetch): Promise<ParseResult> {
  const root = siteRoot(rootInput)
  if (!root) return { format: 'wxr', items: [], errors: ['Enter the site address, for example https://example.com.'], warnings: [], skipped: 0 }
  const base = restBase(root)
  const items: ImportItem[] = []
  const warnings: string[] = []
  for (const [endpoint, type] of [['posts', 'post'], ['pages', 'page']] as const) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      let batch: unknown
      try {
        batch = await get(`${base}/${endpoint}?per_page=${PER_PAGE}&page=${page}&_embed=1`)
      } catch {
        if (page === 1 && endpoint === 'posts') {
          return { format: 'wxr', items: [], errors: ['This site did not answer the WordPress API. Check the address, or upload an export file instead.'], warnings, skipped: 0 }
        }
        break
      }
      if (!Array.isArray(batch) || batch.length === 0) break
      for (const post of batch as WpPost[]) items.push(toItem(post, type, items.length + 1))
      if (batch.length < PER_PAGE) break
    }
  }
  const slugById = new Map(items.filter((i) => i.sourceId).map((i) => [`${i.type}:${i.sourceId}`, i.slug]))
  for (const item of items) if (item.type === 'page' && item.parentRef) item.parentSlug = slugById.get(`page:${item.parentRef}`) ?? null
  warnings.push('Only public content is read from a site address. Drafts, private pages and menus need an export file.')
  return { format: 'wxr', items, errors: items.length ? [] : ['No public pages or posts were found on this site.'], warnings, skipped: 0 }
}
