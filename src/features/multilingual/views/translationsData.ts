import { adminCollectionPath } from '@/admin/adminPaths'

import { globalSettingsPath } from '@/admin/settingsRedirect'
import type { MultilingualSettings } from '../settings'
import { findTranslations, sourceTextOf, valueAtPath, type TranslationRow } from '../store'
import { fieldsForDocument, sourceIdFor, TRANSLATABLE_COLLECTIONS } from '../translatableFields'
import { buildOverviewRows, type OverviewItemInput } from '../translationOverview'
import type { LiveDocument } from '../documentRows'
import { listCategoriesSafe } from '@/features/categories/store'
import { LABEL_KINDS, labelSourceId, splitAttributeValues, type LabelKind } from '../labelText'
import { expand } from '../globalText'
import { GLOBAL_TEXT_SOURCES, globalSourceId, globalTextFields } from '../globalText'

/**
 * Loads every translatable item and its stored translations for the overview.
 *
 * Read as the signed-in user for content (so a document they cannot see is not
 * listed) and with overrideAccess for the translation rows themselves, which
 * the Translations screen owns. A collection that is switched off, or not yet
 * migrated, contributes no items rather than an error.
 *
 * Capped per collection: the overview is a working list, and a site with more
 * than this many documents in one collection should filter by type first.
 *
 * On-page content only. Interface strings (admin and portal chrome) are not
 * listed here; the storefront's own strings stay in interfaceStrings.ts.
 */

export const ITEMS_PER_COLLECTION = 500

type EngineLike = {
  find: (args: Record<string, unknown>) => Promise<{ docs: unknown[] }>
  findByID?: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>
  findGlobal?: (args: { slug: string; depth?: number }) => Promise<Record<string, unknown>>
  create: (args: Record<string, unknown>) => Promise<unknown>
  update: (args: Record<string, unknown>) => Promise<unknown>
}

export type OverviewUser = { id: number; label: string; email: string }

export type OverviewData = {
  /** Documents with at least one translatable field that has source text. */
  items: OverviewItemInput[]
  /** Every loaded document with all of its translatable fields, empty or not. Used to classify stored rows. */
  documents: LiveDocument[]
  stored: TranslationRow[]
}

export type ContentLoad = { items: OverviewItemInput[]; documents: LiveDocument[] }

export async function loadContent(engine: EngineLike, user: unknown): Promise<ContentLoad> {
  const items: OverviewItemInput[] = []
  const documents: LiveDocument[] = []

  for (const source of TRANSLATABLE_COLLECTIONS) {
    let docs: Record<string, unknown>[] = []
    try {
      const result = await engine.find({
        collection: source.slug,
        limit: ITEMS_PER_COLLECTION,
        depth: 0,
        sort: '-updatedAt',
        overrideAccess: false,
        user,
      })
      docs = result.docs as Record<string, unknown>[]
    } catch {
      continue
    }

    for (const doc of docs) {
      const id = String(doc.id)
      const sourceId = sourceIdFor(source.slug, id)
      const allFields = fieldsForDocument(source.slug, doc).map((field) => ({
        fieldPath: field.path,
        label: field.label,
        sourceText: sourceTextOf(valueAtPath(doc, field.path)),
      }))
      const slug = typeof doc.slug === 'string' && doc.slug.length > 0 ? doc.slug : null
      const updatedAt = typeof doc.updatedAt === 'string' ? doc.updatedAt : null

      documents.push({
        collection: source.slug,
        documentId: id,
        sourceId,
        title: String(valueAtPath(doc, source.titleField) ?? `Untitled ${id}`),
        slug,
        updatedAt,
        fields: new Map(allFields.map((field) => [field.fieldPath, field.sourceText])),
      })

      // An empty field has nothing to translate, and an empty source cell teaches a translator nothing.
      const fields = allFields.filter((field) => field.sourceText.length > 0)
      if (fields.length === 0) continue

      items.push({
        sourceKind: 'collection' as const,
        sourceId,
        type: source.slug,
        typeLabel: source.label,
        title: String(valueAtPath(doc, source.titleField) ?? `Untitled ${id}`),
        updatedAt,
        editHref: `${adminCollectionPath(source.slug)}/${id}`,
        fields,
      })
    }
  }

  // Site-wide text: site name and tagline, the menu, the footer (globalText.ts). Listed once each, as items of kind 'global'.
  for (const source of GLOBAL_TEXT_SOURCES) {
    let doc: Record<string, unknown> | null = null
    try {
      doc = (await engine.findGlobal?.({ slug: source.slug, depth: 0 })) ?? null
    } catch {
      doc = null
    }
    if (!doc) continue
    const fields = globalTextFields(source.slug, doc).map((field) => ({ fieldPath: field.path, label: field.label, sourceText: field.text }))
    if (fields.length === 0) continue
    items.push({
      sourceKind: 'global' as const,
      sourceId: globalSourceId(source.slug),
      type: `global:${source.slug}`,
      typeLabel: 'Site text',
      title: source.label,
      updatedAt: typeof doc.updatedAt === 'string' ? doc.updatedAt : null,
      editHref: `/admin${globalSettingsPath(source.slug) ?? `/globals/${source.slug}`}`,
      fields,
    })
  }

  // Names keyed by their text: post categories and tags, shop categories, attribute names and values (labelText.ts).
  const names = await collectLabelNames(engine, user)
  for (const { kind, label } of LABEL_KINDS) {
    const list = [...(names[kind] ?? [])]
    if (list.length === 0) continue
    items.push({
      sourceKind: 'global' as const,
      sourceId: labelSourceId(kind),
      type: `labels:${kind}`,
      typeLabel: 'Names',
      title: label,
      updatedAt: null,
      editHref: null,
      fields: list.map((name) => ({ fieldPath: name, label: name, sourceText: name })),
    })
  }

  return { items, documents }
}

/** Every distinct category, tag and attribute name in use. Reads are capped like the rest of the overview. */
async function collectLabelNames(engine: EngineLike, user: unknown): Promise<Record<LabelKind, Set<string>>> {
  const out: Record<LabelKind, Set<string>> = {
    'blog-category': new Set(),
    'blog-tag': new Set(),
    'shop-category': new Set(),
    'attribute-name': new Set(),
    'attribute-value': new Set(),
  }
  const docsOf = async (collection: string): Promise<unknown[]> => {
    try {
      return (await engine.find({ collection, limit: ITEMS_PER_COLLECTION, depth: 0, overrideAccess: false, user })).docs
    } catch {
      return []
    }
  }
  const take = (set: Set<string>, doc: unknown, path: string) => {
    for (const hit of expand(doc, path.split('.'), [])) set.add(hit.text.trim())
  }
  for (const post of await docsOf('posts')) {
    take(out['blog-category'], post, 'categories.*.name')
    take(out['blog-tag'], post, 'tags.*.name')
  }
  for (const product of await docsOf('products')) {
    take(out['attribute-name'], product, 'attributes.*.name')
    for (const hit of expand(product, 'attributes.*.values'.split('.'), [])) for (const value of splitAttributeValues(hit.text)) out['attribute-value'].add(value)
  }
  for (const row of await listCategoriesSafe('shop')) out['shop-category'].add(row.name)
  for (const row of await listCategoriesSafe('blog')) out['blog-category'].add(row.name)
  return out
}

/** Every document the table can list, with its translatable fields and their current source text. */
export async function loadOverviewData(args: {
  engine: EngineLike
  user: unknown
  settings: MultilingualSettings
}): Promise<OverviewData> {
  const targetLocales = args.settings.activeLocales.filter((code) => code !== args.settings.defaultLocale)
  if (targetLocales.length === 0) return { items: [], documents: [], stored: [] }

  const [content, stored] = await Promise.all([
    loadContent(args.engine, args.user),
    findTranslations(args.engine, { locales: targetLocales }),
  ])

  return { items: content.items, documents: content.documents, stored }
}

const BACKLOG_TTL_MS = 5 * 60_000
const backlogCache = new Map<number, { at: number; value: number }>()

/**
 * How many items still have a language that is not approved - the number on the
 * admin nav badge. The full load behind it is not free, so the answer is kept for
 * five minutes per signed-in user; a badge a minute stale is fine, a page that reads
 * every document on every navigation is not.
 */
export async function countItemsNeedingTranslation(args: {
  engine: EngineLike
  user: unknown
  settings: MultilingualSettings
}): Promise<number> {
  const id = Number((args.user as { id?: unknown } | null)?.id)
  if (!args.settings.enabled || !Number.isInteger(id)) return 0

  const cached = backlogCache.get(id)
  if (cached && Date.now() - cached.at < BACKLOG_TTL_MS) return cached.value

  let value = 0
  try {
    const targets = args.settings.activeLocales.filter((code) => code !== args.settings.defaultLocale)
    const data = await loadOverviewData(args)
    const rows = buildOverviewRows({ items: data.items, stored: data.stored, targetLocales: targets, rules: args.settings.translationRules })
    value = rows.filter((row) => row.cells.some((cell) => cell.status !== 'approved')).length
  } catch {
    value = 0
  }
  backlogCache.set(id, { at: Date.now(), value })
  return value
}

/** Signed-in users who could be assigned, for the pickers. */
export async function loadAssignableUsers(args: { engine: EngineLike; user: unknown }): Promise<OverviewUser[]> {
  try {
    const result = await args.engine.find({
      collection: 'users',
      limit: 500,
      depth: 0,
      overrideAccess: false,
      user: args.user,
    })
    return (result.docs as Array<Record<string, unknown>>).map((doc) => {
      const email = typeof doc.email === 'string' ? doc.email : ''
      const name = typeof doc.name === 'string' && doc.name.trim() ? doc.name : email || `User ${doc.id}`
      return { id: Number(doc.id), label: name, email }
    })
  } catch {
    return []
  }
}
