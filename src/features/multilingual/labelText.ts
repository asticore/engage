import { publishIndex, publishableText } from './availability'
import type { TranslationRow } from './store'
import type { MultilingualSettings } from './settings'

/**
 * Display names of things that are keyed by their name: blog categories and tags, shop categories, product attribute
 * names and values (Task 16, 35b). The name is also what URLs, filters and variation matching use, so these are
 * translated for display only and the stored name never changes.
 *
 * One translation row per name: `sourceKind: 'global'`, source id `labels:<kind>`, field path = the name itself.
 * Pure: `labelServer.ts` loads the rows, `LabelTextsContext.tsx` gives the dictionary to client components.
 */

export type LabelKind = 'blog-category' | 'blog-tag' | 'shop-category' | 'attribute-name' | 'attribute-value'

export const LABEL_KINDS: { kind: LabelKind; label: string }[] = [
  { kind: 'blog-category', label: 'Post categories' },
  { kind: 'blog-tag', label: 'Post tags' },
  { kind: 'shop-category', label: 'Shop categories' },
  { kind: 'attribute-name', label: 'Product attribute names' },
  { kind: 'attribute-value', label: 'Product attribute values' },
]

export const labelSourceId = (kind: LabelKind): string => `labels:${kind}`
export const isLabelSourceId = (sourceId: string): boolean => sourceId.startsWith('labels:')

/** kind -> name -> translated name, for names with a publishable translation only. */
export type LabelDictionary = Partial<Record<LabelKind, Record<string, string>>>

export function buildLabelDictionary(rows: readonly TranslationRow[], locale: string, settings: Pick<MultilingualSettings, 'requireReview'>): LabelDictionary {
  const mine = rows.filter((row) => row.locale === locale && isLabelSourceId(row.sourceId))
  const index = publishIndex(mine)
  const out: LabelDictionary = {}
  for (const row of mine) {
    const kind = row.sourceId.slice('labels:'.length) as LabelKind
    const shown = publishableText(index, settings, locale, row.sourceId, row.fieldPath, row.fieldPath)
    if (shown) (out[kind] ??= {})[row.fieldPath] = shown
  }
  return out
}

/** The name to show: its translation, or the name itself. */
export const translateLabel = (dictionary: LabelDictionary | null | undefined, kind: LabelKind, name: string): string => dictionary?.[kind]?.[name] ?? name

/** Names of a product attribute's values, as stored: "Red | Blue | Green". */
export const splitAttributeValues = (values: unknown): string[] =>
  typeof values === 'string' ? values.split('|').map((value) => value.trim()).filter((value) => value.length > 0) : []
