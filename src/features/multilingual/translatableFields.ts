/**
 * Which fields on which collections are worth translating.
 *
 * Deliberately a hand-written list rather than a walk of each collection's
 * field config. Most fields on a document should not be translated - dates,
 * prices, relationships, image references, booleans - and a generic
 * walker that offers all of them buries the six fields that matter under sixty
 * that do not. Naming them is a minute's work per collection and produces a
 * screen somebody can actually finish.
 *
 * `path` is a dot path into the document. Rich text is addressed by its field
 * name and handled as plain text at the edges (see `store.ts`): translating a
 * whole Lexical tree in a table cell is not something anybody wants to do, so
 * the table offers the flattened text and the front end substitutes it as a
 * single block. That is a deliberate limitation, stated here so it is not
 * mistaken for a bug.
 */

import { blockTextAddresses, type BlockGroup } from './blockText'
import { richTextSubFields } from './richText'
import { parseTiers, tierPath } from '@/features/editScreens/tiers'
import { expand } from './globalText'

/** The field path of a document's slug, when it is translatable (see localizedSlugs.ts). */
export const SLUG_FIELD = 'slug'

export type TranslatableFieldDef = {
  path: string
  label: string
  /** 'text' renders one line, 'long' a textarea. */
  size: 'text' | 'long'
  /** True where the source value is a rich-text tree rather than a string. */
  richText?: boolean
  /** Set on block text (see blockText.ts): the block this field belongs to. */
  group?: BlockGroup
}

export type TranslatableSourceDef = {
  /** Collection slug, matching the engine's own. */
  slug: string
  label: string
  /** Which document field to show in the picker. */
  titleField: string
  /** The document field holding page-builder blocks, when the collection has them. */
  blocksField?: string
  /** Hand-written fields that are always translatable (block text is added per document). */
  fields: TranslatableFieldDef[]
  /** Text inside arrays, by pattern (`fields.*.label`): one translatable field per position, in document order. */
  listFields?: { path: string; label: string; size: 'text' | 'long' }[]
  /** A JSON array of tiers whose `name` and `description` are translatable, keyed by tier id. */
  tiersField?: string
}

export const TRANSLATABLE_COLLECTIONS: TranslatableSourceDef[] = [
  {
    slug: 'pages',
    label: 'Pages',
    titleField: 'title',
    blocksField: 'blocks',
    fields: [
      { path: 'title', label: 'Title', size: 'text' },
      // A translated slug is the URL segment in that language (see localizedSlugs.ts).
      { path: 'slug', label: 'Slug', size: 'text' },
      { path: 'seo.metaTitle', label: 'SEO title', size: 'text' },
      { path: 'seo.metaDescription', label: 'SEO description', size: 'long' },
    ],
  },
  {
    slug: 'posts',
    label: 'Posts',
    titleField: 'title',
    blocksField: 'layout',
    fields: [
      { path: 'title', label: 'Title', size: 'text' },
      { path: 'slug', label: 'Slug', size: 'text' },
      { path: 'excerpt', label: 'Excerpt', size: 'long' },
      { path: 'content', label: 'Body', size: 'long', richText: true },
      { path: 'seo.metaTitle', label: 'SEO title', size: 'text' },
      { path: 'seo.metaDescription', label: 'SEO description', size: 'long' },
    ],
  },
  {
    slug: 'products',
    label: 'Products',
    titleField: 'title',
    blocksField: 'layout',
    fields: [
      { path: 'title', label: 'Title', size: 'text' },
      { path: 'slug', label: 'Slug', size: 'text' },
      { path: 'description', label: 'Description', size: 'long', richText: true },
      { path: 'seo.metaTitle', label: 'SEO title', size: 'text' },
      { path: 'seo.metaDescription', label: 'SEO description', size: 'long' },
    ],
  },
  {
    slug: 'events',
    label: 'Events',
    titleField: 'title',
    fields: [
      { path: 'title', label: 'Title', size: 'text' },
      { path: 'summary', label: 'Summary', size: 'long' },
      { path: 'description', label: 'Description', size: 'long', richText: true },
      { path: 'location.venueName', label: 'Venue name', size: 'text' },
      { path: 'location.address', label: 'Address', size: 'long' },
      { path: 'seo.metaTitle', label: 'SEO title', size: 'text' },
      { path: 'seo.metaDescription', label: 'SEO description', size: 'long' },
    ],
    tiersField: 'ticketTiers',
  },
  {
    // A reusable section is translated once, here, and applied wherever it is embedded.
    slug: 'reusable-sections',
    label: 'Reusable section',
    titleField: 'name',
    blocksField: 'blocks',
    fields: [
      { path: 'name', label: 'Name', size: 'text' },
      { path: 'description', label: 'Description', size: 'long' },
    ],
  },
  {
    // Form wording: title, field labels, placeholders, help text, choice labels and the messages. Field names and
    // choice values are never translated: they are what an entry stores.
    slug: 'forms',
    label: 'Forms',
    titleField: 'title',
    fields: [
      { path: 'title', label: 'Title', size: 'text' },
      { path: 'settings.submitButtonLabel', label: 'Submit button', size: 'text' },
      { path: 'settings.successMessage', label: 'Success message', size: 'long' },
      { path: 'settings.errorMessage', label: 'Error message', size: 'long' },
    ],
    listFields: [
      { path: 'fields.*.label', label: 'Field label', size: 'text' },
      { path: 'fields.*.placeholder', label: 'Placeholder', size: 'text' },
      { path: 'fields.*.helpText', label: 'Help text', size: 'long' },
      { path: 'fields.*.options.*.label', label: 'Choice', size: 'text' },
    ],
  },
  {
    slug: 'faqs',
    label: 'FAQs',
    titleField: 'question',
    fields: [
      { path: 'question', label: 'Question', size: 'text' },
      { path: 'answer', label: 'Answer', size: 'long', richText: true },
      { path: 'category', label: 'Category', size: 'text' },
    ],
  },
]

const BY_SLUG = new Map(TRANSLATABLE_COLLECTIONS.map((entry) => [entry.slug, entry]))

export const translatableSource = (slug: string): TranslatableSourceDef | undefined => BY_SLUG.get(slug)

/**
 * Every translatable field of one document: the fixed fields above, then the
 * text inside its builder blocks, in document order. Block text depends on the
 * document, so callers that list, edit, draft or overlay a document use this
 * rather than `source.fields`. Empty source text is still returned here; the
 * callers filter it, as they always have.
 */
export function fieldsForDocument(slug: string, doc: unknown): TranslatableFieldDef[] {
  const source = translatableSource(slug)
  if (!source) return []
  const fixed = source.fields.flatMap((field) => (field.richText ? richTextFieldsFor(field, doc) : [field]))
  if (source.tiersField) fixed.push(...tierFieldsFor(doc, source.tiersField))
  for (const pattern of source.listFields ?? []) {
    for (const hit of expand(doc, pattern.path.split('.'), [])) {
      const where = hit.path.split('.').filter((part) => /^\d+$/.test(part)).map((index) => Number(index) + 1)
      fixed.push({ path: hit.path, label: `${pattern.label}${where.length ? ` ${where.join('.')}` : ''}`, size: pattern.size })
    }
  }
  fixed.push(...customFieldTextFor(slug, doc))
  if (!source.blocksField) return fixed
  const blockFields: TranslatableFieldDef[] = blockTextAddresses(doc, source.blocksField).map((address) => ({
    path: address.fieldPath,
    label: address.label,
    size: address.size,
    group: address.group,
  }))
  return [...fixed, ...blockFields]
}

/** Collections whose documents carry Extra fields (the `customFields` JSON), so their text values can be translated. */
const CUSTOM_FIELD_SOURCES = new Set(['pages', 'posts', 'products', 'events'])
const CUSTOM_FIELD_NAME = /^[a-z0-9_]{1,64}$/
/** Values that are data rather than wording: addresses, numbers, dates and colours stay as they are. */
const NOT_WORDING = /^(?:https?:\/\/|mailto:|tel:|\/|#|\d{4}-\d{2}-\d{2}|[+-]?[\d.,\s]+$)/i

/**
 * The text values of a document's Extra fields, one translatable field per top-level text value, so a
 * `{{field:tagline}}` merge tag can show the visitor's language. Nested values (groups, repeaters) are
 * left in the default language. Grouped, so a missing translation shows the default text.
 */
function customFieldTextFor(slug: string, doc: unknown): TranslatableFieldDef[] {
  if (!CUSTOM_FIELD_SOURCES.has(slug) || !doc || typeof doc !== 'object') return []
  const values = (doc as Record<string, unknown>).customFields
  if (!values || typeof values !== 'object' || Array.isArray(values)) return []
  const out: TranslatableFieldDef[] = []
  for (const [name, value] of Object.entries(values as Record<string, unknown>)) {
    if (!CUSTOM_FIELD_NAME.test(name) || typeof value !== 'string') continue
    const text = value.trim()
    if (text === '' || text.length > 5000 || NOT_WORDING.test(text)) continue
    const group = { key: 'customFields', blockType: 'customFields', blockLabel: 'Extra fields', preview: text.slice(0, 60) }
    out.push({ path: `customFields.${name}`, label: `Extra field · ${name}`, size: text.length > 80 || text.includes('\n') ? 'long' : 'text', group })
  }
  return out
}

/**
 * Name and description of each saved tier, keyed by its stable id. A tier without
 * an id (saved before ids were assigned) is not listed until it is saved again.
 */
function tierFieldsFor(doc: unknown, tiersField: string): TranslatableFieldDef[] {
  const value = doc && typeof doc === 'object' ? (doc as Record<string, unknown>)[tiersField] : undefined
  const out: TranslatableFieldDef[] = []
  for (const tier of parseTiers(value)) {
    if (!tier.id) continue
    const group = { key: tiersField, blockType: 'ticketTier', blockLabel: 'Ticket tiers', preview: tier.name.slice(0, 60) }
    out.push({ path: tierPath(tier.id, 'name'), label: `${tier.name} · Name`, size: 'text', group })
    if (tier.description.trim()) {
      out.push({ path: tierPath(tier.id, 'description'), label: `${tier.name} · Description`, size: 'long', group })
    }
  }
  return out
}

/**
 * A rich text field becomes one plain sub-field per text node (see richText.ts),
 * grouped under the field so the translate panel shows them together.
 */
function richTextFieldsFor(field: TranslatableFieldDef, doc: unknown): TranslatableFieldDef[] {
  const value = doc && typeof doc === 'object' ? (doc as Record<string, unknown>)[field.path] : undefined
  return richTextSubFields({ field: field.path, label: field.label, value }).map((sub) => ({
    path: sub.path,
    label: sub.label,
    size: sub.size,
    group: {
      key: field.path,
      blockType: 'richText',
      blockLabel: field.label,
      preview: sub.text.trim().replace(/\s+/g, ' ').slice(0, 60),
    },
  }))
}

/** `<collection>:<document id>` - the value stored in `eg_translations.source_id`. */
export const sourceIdFor = (slug: string, documentId: string | number): string => `${slug}:${documentId}`
