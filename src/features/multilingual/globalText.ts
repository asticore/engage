/**
 * Site-wide text that is not a document: the header menu and announcement, the footer, the site name and tagline
 * (Task 16, 35b). Each is a global, translated like a document: rows with `sourceKind: 'global'` and the source id
 * `global:<slug>`, one row per text value, addressed by a dot path with array positions (`menu.0.label`).
 *
 * Pure: no engine, no request. `applyTranslations.ts` loads the rows; the Translations screen lists the items.
 * A translation shows only while its stored source text still matches the current text (see overlay.ts), so
 * reordering a menu never puts the wrong words on a link.
 */

export type GlobalTextDef = {
  slug: string
  label: string
  /** Paths to translate. `*` stands for every position of an array. */
  patterns: { path: string; label: string; size: 'text' | 'long' }[]
}

export const GLOBAL_TEXT_SOURCES: GlobalTextDef[] = [
  {
    slug: 'site-settings',
    label: 'Site title and tagline',
    patterns: [
      { path: 'siteName', label: 'Site name', size: 'text' },
      { path: 'tagline', label: 'Tagline', size: 'text' },
    ],
  },
  {
    slug: 'header',
    label: 'Header and menu',
    patterns: [
      { path: 'menu.*.label', label: 'Menu item', size: 'text' },
      { path: 'menu.*.children.*.label', label: 'Dropdown item', size: 'text' },
      { path: 'announcementBar.text', label: 'Announcement bar', size: 'long' },
    ],
  },
  {
    slug: 'footer',
    label: 'Footer',
    patterns: [
      { path: 'bottomText', label: 'Footer blurb', size: 'long' },
      { path: 'columns.*.title', label: 'Column title', size: 'text' },
      { path: 'columns.*.links.*.label', label: 'Column link', size: 'text' },
      { path: 'contact.address', label: 'Address', size: 'long' },
      { path: 'copyrightText', label: 'Copyright line', size: 'text' },
    ],
  },
]

const BY_SLUG = new Map(GLOBAL_TEXT_SOURCES.map((entry) => [entry.slug, entry]))
export const globalTextSource = (slug: string): GlobalTextDef | undefined => BY_SLUG.get(slug)
export const globalSourceId = (slug: string): string => `global:${slug}`

export type GlobalTextField = { path: string; label: string; size: 'text' | 'long'; text: string }

/** Every path a pattern matches in the document, with the text found there. Empty and non-text values are skipped. */
export function expand(doc: unknown, parts: string[], prefix: string[]): { path: string; text: string }[] {
  if (parts.length === 0) {
    return typeof doc === 'string' && doc.trim().length > 0 ? [{ path: prefix.join('.'), text: doc }] : []
  }
  const [head, ...rest] = parts
  if (head === '*') {
    if (!Array.isArray(doc)) return []
    return doc.flatMap((item, index) => expand(item, rest, [...prefix, String(index)]))
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return []
  return expand((doc as Record<string, unknown>)[head as string], rest, [...prefix, head as string])
}

/** The translatable text of one global as it reads now, in document order. */
export function globalTextFields(slug: string, doc: unknown): GlobalTextField[] {
  const source = globalTextSource(slug)
  if (!source) return []
  const out: GlobalTextField[] = []
  for (const pattern of source.patterns) {
    for (const hit of expand(doc, pattern.path.split('.'), [])) {
      const where = hit.path.split('.').filter((part) => /^\d+$/.test(part))
      const suffix = where.length > 0 ? ` ${where.map((index) => Number(index) + 1).join('.')}` : ''
      out.push({ path: hit.path, label: `${pattern.label}${suffix}`, size: pattern.size, text: hit.text })
    }
  }
  return out
}

/** Immutable set of a string at a dot path that may pass through arrays. */
export function setAtPath<T>(doc: T, path: string, value: string): T {
  const [head, ...rest] = path.split('.')
  if (head === undefined) return doc
  const next = (current: unknown): unknown => (rest.length === 0 ? value : setAtPath(current, rest.join('.'), value))
  if (Array.isArray(doc)) {
    const index = Number(head)
    if (!Number.isInteger(index) || index < 0 || index >= doc.length) return doc
    const copy = doc.slice()
    copy[index] = next(doc[index])
    return copy as T
  }
  if (!doc || typeof doc !== 'object') return doc
  const base = doc as Record<string, unknown>
  return { ...base, [head]: next(base[head]) } as T
}

/**
 * Overlays the published translation of each text value. `lookup` gets the source id, the path and the current text,
 * and returns the text to show or null. A missing translation keeps the original: a blank site name or menu label
 * would hide the link or the brand, so site-wide text always falls back to the default language.
 */
export function overlayGlobal<T>(
  doc: T,
  slug: string,
  lookup: (sourceId: string, fieldPath: string, currentSourceText: string) => string | null,
): T {
  if (!globalTextSource(slug) || !doc || typeof doc !== 'object') return doc
  let out = doc
  const sourceId = globalSourceId(slug)
  for (const field of globalTextFields(slug, doc)) {
    const translated = lookup(sourceId, field.path, field.text)
    if (translated !== null && translated.trim().length > 0) out = setAtPath(out, field.path, translated)
  }
  return out
}
