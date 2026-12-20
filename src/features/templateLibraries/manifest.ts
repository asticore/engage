import { cleanRelativePath, parseManifest, SLUG_RE } from '@/features/templateRepos/manifest'
import { LIBRARY_ITEM_TYPES, LIMITS, type LibraryItemType, type Result, type TemplateKind } from '@/features/templateRepos/types'

import { SITE_TEMPLATE_KINDS } from '@/features/siteTemplates/kinds'
import { LIBRARY_LIMITS, type LibraryItem, type LibraryManifest } from './types'

/**
 * The library manifest (`library.json`). Strict: a malformed file is refused with a plain reason, and
 * nothing is repaired. Pure functions, no network. See docs/template-libraries.md for the format.
 */

const ok = <T>(value: T): Result<T> => ({ ok: true, value })
const fail = <T>(error: string): Result<T> => ({ ok: false, error })

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > max) return null
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null
  return trimmed
}

const IMAGE_PATH_RE = /\.(png|jpe?g|webp)$/i

/** Validates a parsed `library.json` object. */
export function validateLibraryManifest(data: unknown): Result<LibraryManifest> {
  if (!isPlainObject(data)) return fail('The library file must be a JSON object.')
  if (data.format !== 'engage-library') return fail('The library file needs "format": "engage-library".')
  if (data.schemaVersion !== 1 && data.schemaVersion !== 2) return fail('The library file "schemaVersion" must be 1 or 2.')
  const name = cleanText(data.name, 120)
  if (!name) return fail('The library file needs a "name" of up to 120 characters.')
  if (!Array.isArray(data.items)) return fail('The library file needs an "items" list.')
  if (data.items.length > LIBRARY_LIMITS.maxItems) return fail(`The library lists more than ${LIBRARY_LIMITS.maxItems} items.`)

  const items: LibraryItem[] = []
  const slugs = new Set<string>()
  for (const entry of data.items) {
    if (!isPlainObject(entry)) return fail('Every item must be an object.')
    const slug = typeof entry.slug === 'string' ? entry.slug : ''
    if (!SLUG_RE.test(slug)) return fail(`The item name "${String(entry.slug).slice(0, 40)}" is not valid. Use lower case letters, numbers and dashes.`)
    if (slugs.has(slug)) return fail(`The item "${slug}" appears twice.`)
    slugs.add(slug)

    const title = cleanText(entry.title, 120)
    if (!title) return fail(`The item "${slug}" needs a title of up to 120 characters.`)
    const rawKind = entry.kind
    // site-template, loop and popup items hold a tree like a section: they list as a section, with a type saying what they make.
    const newKind = rawKind === 'site-template' || rawKind === 'loop' || rawKind === 'popup' ? rawKind : null
    const kind = newKind ? 'section' : rawKind
    if (kind !== 'page' && kind !== 'section') return fail(`The item "${slug}" must have "kind": "page", "section", "site-template", "loop" or "popup".`)

    const category = entry.category === undefined ? 'General' : cleanText(entry.category, 60)
    if (!category) return fail(`The category of "${slug}" must be text of up to 60 characters.`)

    let tags: string[] = []
    if (entry.tags !== undefined) {
      if (!Array.isArray(entry.tags) || entry.tags.length > 10) return fail(`The tags of "${slug}" must be a list of up to 10 words.`)
      for (const tag of entry.tags) {
        const clean = cleanText(tag, 40)
        if (!clean) return fail(`A tag on "${slug}" is not valid.`)
        tags.push(clean)
      }
      tags = Array.from(new Set(tags))
    }

    const preview = cleanRelativePath(entry.preview, { strict: true })
    if (!preview || !IMAGE_PATH_RE.test(preview)) return fail(`The preview of "${slug}" must be a PNG, JPEG or WebP picture path inside the library folder.`)
    const file = cleanRelativePath(entry.file, { strict: true })
    if (!file || !file.endsWith('.json')) return fail(`The file of "${slug}" must be a .json path inside the library folder.`)

    const extra: Partial<LibraryItem> = {}
    if (newKind) extra.type = newKind
    if (entry.type !== undefined && !newKind) {
      if (typeof entry.type !== 'string' || !(LIBRARY_ITEM_TYPES as readonly string[]).includes(entry.type)) return fail(`The type of "${slug}" must be one of: ${LIBRARY_ITEM_TYPES.join(', ')}.`)
      extra.type = entry.type as LibraryItemType
    }
    for (const key of ['industry', 'style'] as const) {
      if (entry[key] === undefined) continue
      const clean = cleanText(entry[key], 40)
      if (!clean) return fail(`The ${key} of "${slug}" must be text of up to 40 characters.`)
      extra[key] = clean
    }
    if (entry.siteKind !== undefined || newKind === 'site-template') {
      if (typeof entry.siteKind !== 'string') return fail(`The siteKind of "${slug}" must be text.`)
      if (newKind === 'site-template' && /^[a-z0-9-]+-site$/.test(entry.siteKind) && !(SITE_TEMPLATE_KINDS as readonly string[]).includes(entry.siteKind)) {
        // A whole website of several pages ("agency-site"): listed as a full website, built from the Templates hub.
        extra.type = 'website'
      } else {
        // A newer library may use kinds this site does not know yet: skip those items, keep the rest.
        if (!(SITE_TEMPLATE_KINDS as readonly string[]).includes(entry.siteKind)) continue
        extra.siteKind = entry.siteKind
      }
    } else if (newKind === 'loop') {
      extra.siteKind = 'loop'
    }
    if (entry.pairWith !== undefined) {
      if (typeof entry.pairWith !== 'string' || !SLUG_RE.test(entry.pairWith) || entry.pairWith === slug) return fail(`The pairWith of "${slug}" must be the slug of another item.`)
      extra.pairWith = entry.pairWith
    }
    if (entry.theme !== undefined) {
      // "mixed" is what the examples library calls a design that suits both.
      const theme = entry.theme === 'mixed' ? 'both' : entry.theme
      if (theme !== 'light' && theme !== 'dark' && theme !== 'both') return fail(`The theme of "${slug}" must be "light", "dark" or "both".`)
      extra.theme = theme
    }
    if (entry.previewDark !== undefined) {
      const dark = cleanRelativePath(entry.previewDark, { strict: true })
      if (!dark || !IMAGE_PATH_RE.test(dark)) return fail(`The previewDark of "${slug}" must be a PNG, JPEG or WebP picture path inside the library folder.`)
      extra.previewDark = dark
    }

    items.push({ slug, title, kind: kind as TemplateKind, category, tags, preview, file, ...extra })
  }
  for (const item of items) {
    if (item.pairWith && !slugs.has(item.pairWith)) return fail(`The pairWith of "${item.slug}" names "${item.pairWith}", which is not in the library.`)
  }
  let languages = ['en']
  if (data.languages !== undefined) {
    if (!Array.isArray(data.languages) || data.languages.length === 0 || data.languages.length > 30) return fail('The library file "languages" must be a list of up to 30 language codes such as "en" or "de".')
    languages = []
    for (const code of data.languages) {
      const clean = typeof code === 'string' ? code.trim() : ''
      if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(clean)) return fail('The library file "languages" must hold language codes such as "en", "de" or "zh-Hans".')
      if (!languages.includes(clean)) languages.push(clean)
    }
  }
  return ok({ format: 'library', name, languages, items })
}

/**
 * Adds what only `catalog.json` carries to the items of a library: the dark preview picture, the effect names and a
 * one-line description. Best effort: a missing or broken catalog changes nothing, and a field `library.json` already
 * sets is never replaced. Pictures keep the same strict path rules as the manifest.
 */
export function enrichFromCatalog(manifest: LibraryManifest, catalogText: unknown): LibraryManifest {
  if (typeof catalogText !== 'string') return manifest
  let data: unknown
  try {
    data = JSON.parse(catalogText)
  } catch {
    return manifest
  }
  const entries = isPlainObject(data) && Array.isArray(data.items) ? data.items : []
  const bySlug = new Map<string, Record<string, unknown>>()
  for (const entry of entries) if (isPlainObject(entry) && typeof entry.slug === 'string') bySlug.set(entry.slug, entry)
  const items = manifest.items.map((item): LibraryItem => {
    const extra = bySlug.get(item.slug)
    if (!extra) return item
    const next: LibraryItem = { ...item }
    if (!next.previewDark) {
      const dark = cleanRelativePath(extra.previewDark, { strict: true })
      if (dark && IMAGE_PATH_RE.test(dark)) next.previewDark = dark
    }
    if (Array.isArray(extra.effects)) {
      const effects = extra.effects.filter((e): e is string => typeof e === 'string' && /^[a-z0-9-]{1,30}$/.test(e)).slice(0, 12)
      if (effects.length > 0) next.effects = effects
    }
    const description = cleanText(extra.description, 300)
    if (description) next.description = description
    return next
  })
  return { ...manifest, items }
}

/** Parses the text of a `library.json` file under the byte cap. */
export function parseLibraryText(text: unknown): Result<LibraryManifest> {
  if (typeof text !== 'string') return fail('The library file is not text.')
  if (new TextEncoder().encode(text).length > LIMITS.manifestBytes) return fail(`The library file is too large (the limit is ${Math.round(LIMITS.manifestBytes / 1024)} KB).`)
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return fail('The library file is not valid JSON.')
  }
  return validateLibraryManifest(data)
}

/**
 * Reads an older template repository (`manifest.json` with `templates`, see src/features/templateRepos)
 * as a library. Its categories become item categories, so the lists look the same.
 */
export function parseLegacyManifestText(text: unknown): Result<LibraryManifest> {
  const parsed = parseManifest(text)
  if (!parsed.ok) return fail(parsed.error)
  const labels = new Map(parsed.value.categories.map((category) => [category.key, category.label]))
  return ok({
    format: 'legacy',
    name: parsed.value.name,
    languages: ['en'],
    items: parsed.value.templates.map((entry) => ({ ...entry, category: labels.get(entry.category) ?? entry.category })),
  })
}
