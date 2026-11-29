import type { EmailBlock } from './design/types'
import { validateEmailBlocks } from './design/validate'
import { isKnownLocale } from '@/features/multilingual/locales'

/**
 * Owner-edited email wording per language (Task 16, 35c).
 *
 * Stored on the `email-templates` global as one JSON column, `languageWording`:
 * `{ "fr": { "accountReset": { "subject": "...", "blocks": [...] } } }`. A language with no entry for an email
 * keeps the built-in translation (src/features/email/builtInTemplates.ts). The default wording and design stay
 * in the existing per-email groups and apply to the site's default language and to any language without its own.
 *
 * The designer addresses a language version as `<key>@<locale>`; `splitKey` reads that back.
 */

export type LanguageWording = { subject: string; blocks: EmailBlock[] }
type Store = Record<string, Record<string, LanguageWording>>

export const LANGUAGE_FIELD = 'languageWording'

/** `accountReset@fr` -> base `accountReset`, locale `fr`. A plain key has no locale. Null locale when it is not a known one. */
export const splitKey = (key: string): { base: string; locale: string | null; valid: boolean } => {
  const at = key.indexOf('@')
  if (at < 0) return { base: key, locale: null, valid: true }
  const locale = key.slice(at + 1)
  return { base: key.slice(0, at), locale: isKnownLocale(locale) ? locale : null, valid: isKnownLocale(locale) }
}

export const languageKey = (base: string, locale: string): string => `${base}@${locale}`

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** The stored map, checked: unknown shapes and invalid designs are dropped, never thrown. */
export const readLanguageWording = (stored: unknown): Store => {
  const raw = isObject(stored) ? stored[LANGUAGE_FIELD] : undefined
  const parsed = typeof raw === 'string' ? safeParse(raw) : raw
  if (!isObject(parsed)) return {}
  const out: Store = {}
  for (const [locale, emails] of Object.entries(parsed)) {
    if (!isObject(emails)) continue
    for (const [key, entry] of Object.entries(emails)) {
      if (!isObject(entry) || typeof entry.subject !== 'string' || !entry.subject.trim()) continue
      const checked = validateEmailBlocks(entry.blocks)
      if (!checked.ok || checked.blocks.length === 0) continue
      ;(out[locale] ??= {})[key] = { subject: entry.subject, blocks: checked.blocks }
    }
  }
  return out
}

const safeParse = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** The owner's version of one email in one language, or null to use the built-in translation. */
export const wordingFor = (stored: unknown, locale: string | null | undefined, key: string): LanguageWording | null => {
  if (!locale) return null
  const map = readLanguageWording(stored)
  return map[locale]?.[key] ?? map[locale.split('-')[0] ?? '']?.[key] ?? null
}

/** The `languageWording` value to write after saving one language version. */
export const savePatch = (stored: unknown, locale: string, key: string, subject: string, blocks: EmailBlock[]): Record<string, unknown> => {
  const map = readLanguageWording(stored)
  return { [LANGUAGE_FIELD]: { ...map, [locale]: { ...(map[locale] ?? {}), [key]: { subject, blocks } } } }
}

/** The `languageWording` value to write after removing one language version (back to the built-in translation). */
export const removePatch = (stored: unknown, locale: string, key: string): Record<string, unknown> => {
  const map = readLanguageWording(stored)
  const { [key]: _gone, ...rest } = map[locale] ?? {}
  const next: Store = { ...map }
  if (Object.keys(rest).length === 0) delete next[locale]
  else next[locale] = rest
  return { [LANGUAGE_FIELD]: next }
}
