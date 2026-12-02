/**
 * Reads a WordPress WXR export (.xml). Keeps items of type post and page.
 * Attachments, menu items, revisions, trashed and auto-draft entries are
 * left out and counted. Pages are linked to their parents by WordPress id,
 * which is turned into a slug in a second pass.
 */

import { readMenu } from './menus'
import { itemSlug, parseDate, statusFromWordPress } from './items'
import { childNamed, childrenNamed, findFirst, parseMarkup, textOf, type MarkupNode } from './markup'
import type { ImportComment, ImportItem, ParseResult } from './types'

const SKIP_STATUSES = new Set(['trash', 'auto-draft'])

function uniqueCategories(item: MarkupNode): string[] {
  const names = childrenNamed(item, 'category')
    .filter((node) => (node.attrs.domain ?? '') === 'category')
    .map((node) => textOf(node).trim())
    .filter((name) => name.length > 0)
  return [...new Set(names)]
}

function uniqueByDomain(item: MarkupNode, domain: string): string[] {
  const names = childrenNamed(item, 'category')
    .filter((node) => (node.attrs.domain ?? '') === domain)
    .map((node) => textOf(node).trim())
    .filter((name) => name.length > 0)
  return [...new Set(names)]
}

/** Path part of an old WordPress address, or undefined when it is the home page or not usable. */
export function oldPathOf(link: string): string | undefined {
  try {
    const path = new URL(link.trim()).pathname.replace(/\/+$/, '')
    return path && path !== '/' ? path : undefined
  } catch {
    return undefined
  }
}

function readComments(entry: MarkupNode): ImportComment[] {
  return childrenNamed(entry, 'wp:comment')
    .filter((c) => ['1', '0'].includes(textOf(childNamed(c, 'wp:comment_approved')).trim()) && !textOf(childNamed(c, 'wp:comment_type')).trim().match(/^(pingback|trackback)$/))
    .map((c) => ({
      id: textOf(childNamed(c, 'wp:comment_id')).trim(),
      parentId: textOf(childNamed(c, 'wp:comment_parent')).trim(),
      author: textOf(childNamed(c, 'wp:comment_author')).trim() || 'Guest',
      email: textOf(childNamed(c, 'wp:comment_author_email')).trim(),
      date: parseDate(textOf(childNamed(c, 'wp:comment_date_gmt'))),
      content: textOf(childNamed(c, 'wp:comment_content')).trim(),
    }))
    .filter((c) => c.content)
}

/** One WXR item as an import item, or null for types and statuses this import leaves out. */
function readItem(entry: MarkupNode, ordinal: number): ImportItem | null {
  const type = textOf(childNamed(entry, 'wp:post_type')).toLowerCase()
  const status = textOf(childNamed(entry, 'wp:status')).toLowerCase()
  if ((type !== 'post' && type !== 'page') || SKIP_STATUSES.has(status)) return null
  const postId = textOf(childNamed(entry, 'wp:post_id'))
  const parentId = textOf(childNamed(entry, 'wp:post_parent'))
  return {
    ref: `${type} ${postId || ordinal}`,
    type: type === 'page' ? 'page' : 'post',
    title: textOf(childNamed(entry, 'title')),
    slug: textOf(childNamed(entry, 'wp:post_name')),
    html: textOf(childNamed(entry, 'content:encoded')),
    excerpt: textOf(childNamed(entry, 'excerpt:encoded')),
    status: statusFromWordPress(status),
    date: parseDate(textOf(childNamed(entry, 'wp:post_date_gmt'))),
    parentSlug: null,
    categories: type === 'page' ? [] : uniqueCategories(entry),
    sourceId: postId || undefined,
    parentRef: parentId && parentId !== '0' ? parentId : undefined,
    tags: type === 'page' ? [] : uniqueByDomain(entry, 'post_tag'),
    oldPath: oldPathOf(textOf(childNamed(entry, 'link'))),
    authorName: textOf(childNamed(entry, 'dc:creator')) || undefined,
    comments: type === 'post' ? readComments(entry) : [],
  }
}

export function parseWxr(text: string): ParseResult {
  const doc = parseMarkup(text)
  const channel = findFirst(doc, 'channel')
  if (!channel) {
    return { format: 'wxr', items: [], errors: ['This does not look like a WordPress export: no channel was found in the file.'], warnings: [], skipped: 0 }
  }

  const items: ImportItem[] = []
  let skipped = 0
  let ordinal = 0
  for (const entry of childrenNamed(channel, 'item')) {
    ordinal++
    const item = readItem(entry, ordinal)
    if (item) items.push(item)
    else skipped++
  }

  // Second pass: WordPress parent ids become parent slugs for pages.
  const slugById = new Map<string, string>()
  for (const item of items) if (item.sourceId) slugById.set(item.sourceId, itemSlug(item))
  let orphans = 0
  for (const item of items) {
    if (item.type !== 'page' || !item.parentRef) continue
    const slug = slugById.get(item.parentRef)
    if (slug) item.parentSlug = slug
    else orphans++
  }
  const warnings: string[] = []
  if (orphans) warnings.push(`${orphans} page(s) had a parent that is not in this file, so they will be imported at the top level.`)

  // wp:author blocks give each login an email, so the importer can match site users.
  const emailByLogin = new Map<string, string>()
  for (const author of childrenNamed(channel, 'wp:author')) {
    const login = textOf(childNamed(author, 'wp:author_login')).trim()
    const email = textOf(childNamed(author, 'wp:author_email')).trim().toLowerCase()
    if (login && email) emailByLogin.set(login, email)
  }
  for (const item of items) if (item.authorName && emailByLogin.has(item.authorName)) item.authorEmail = emailByLogin.get(item.authorName)
  const entries = childrenNamed(channel, 'item')
  const siteHost = (() => {
    try {
      return new URL(textOf(childNamed(channel, 'link')).trim()).host
    } catch {
      return ''
    }
  })()
  const menu = readMenu(entries, items, siteHost)
  const errors = items.length === 0 ? ['No pages or posts were found in this file.'] : []
  return { format: 'wxr', items, errors, warnings, skipped, menu }
}
