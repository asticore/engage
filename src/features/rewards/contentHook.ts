import type { CollectionAfterChangeHook } from '@/engine'

import type { RewardAction } from './rewardActions'

/**
 * afterChange on pages, posts, products, media and product reviews: points for a real change made by a person in the admin.
 *
 * Opt-in: only a request marked `rewardable` earns (the REST save route marks saves made with a session, not an API key).
 * Imports, seeds, bulk tools, AI agents and timers call the engine without the mark, so they earn nothing here.
 */

type Doc = Record<string, unknown>
type Collection = 'pages' | 'posts' | 'products' | 'product-reviews' | 'media'

/** Bookkeeping that a save changes without the person changing the content. */
const NOT_CONTENT = /^(id|createdAt|updatedAt|publishedAt|publishedDate|_status|review.*|pagespeed.*|readingTime|author|lastEditedBy|sortOrder|locks|trashedAt)$/

/** The content of a document as text. Empty values, block ids and key order do not count. */
export function contentKey(value: unknown, top = true): string {
  const clean = (v: unknown, root: boolean): unknown => {
    if (v === null || v === undefined || v === '' || v === false) return undefined
    if (Array.isArray(v)) {
      const items = v.map((item) => clean(item, false) ?? null)
      return items.length > 0 ? items : undefined
    }
    if (typeof v !== 'object') return v
    const out: Doc = {}
    for (const key of Object.keys(v as Doc).sort()) {
      if (key === 'id' || (root && NOT_CONTENT.test(key))) continue
      const inner = clean((v as Doc)[key], false)
      if (inner !== undefined) out[key] = inner
    }
    return Object.keys(out).length > 0 ? out : undefined
  }
  return JSON.stringify(clean(value, top)) ?? ''
}

const filled = (value: unknown): boolean => contentKey(value, false) !== ''

const hasText = (value: unknown): boolean => typeof value === 'string' && value.trim() !== ''

/** What a save earned, or null. Pure. */
export function contentAward(collection: Collection, doc: Doc, previous: Doc | null): RewardAction | null {
  if (collection === 'media') return Boolean(previous?.id) && !hasText(previous?.alt) && hasText(doc.alt) ? 'alt.fix' : null
  if (collection === 'product-reviews') return previous?.status === 'pending' && doc.status === 'approved' ? 'review.answer' : null
  if (doc._status !== 'published' || doc.trashedAt) return null
  if (collection === 'pages' && !filled(doc.blocks) && !filled(doc.layout)) return null
  if (collection === 'posts' && !filled(doc.content) && !filled(doc.blocks) && !filled(doc.layout)) return null
  if (previous?._status !== 'published') return collection === 'pages' ? 'page.publish' : collection === 'posts' ? 'post.publish' : 'product.add'
  if (collection === 'products' || contentKey(doc) === contentKey(previous)) return null
  return collection === 'pages' ? 'page.update' : 'post.update'
}

/** True when a page still holds exactly the blocks of the template it was made from. */
async function isUntouchedStarter(engine: { findByID: (args: Record<string, unknown>) => Promise<unknown> }, doc: Doc): Promise<boolean> {
  const template = doc.template && typeof doc.template === 'object' ? (doc.template as Doc).id : doc.template
  if (!template) return false
  const source = (await engine.findByID({ collection: 'page-templates', id: template, depth: 0, overrideAccess: true }).catch((): null => null)) as Doc | null
  return Boolean(source) && contentKey(source?.blocks, false) === contentKey(doc.blocks, false)
}

export const rewardAfterChange =
  (collection: Collection): CollectionAfterChangeHook =>
  async ({ doc, previousDoc, req }) => {
    try {
      const request = req as unknown as { rewardable?: boolean; user?: unknown; engine: Parameters<typeof isUntouchedStarter>[0] }
      const record = doc as Doc | null
      if (!request.rewardable || !request.user || !record) return doc
      const action = contentAward(collection, record, (previousDoc as Doc | null) ?? null)
      if (!action) return doc
      // Loaded here: the collection files import this module, and the award code reads the engine.
      const { awardWhen } = await import('./award')
      awardWhen(request.user, async () => (collection === 'pages' && (await isUntouchedStarter(request.engine, record)) ? [] : [{ action, itemId: `${collection}:${String(record.id)}` }]))
    } catch (error) {
      console.error('points could not be worked out', error)
    }
    return doc
  }
