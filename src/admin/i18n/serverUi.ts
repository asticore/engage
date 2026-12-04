import 'server-only'

import { headers } from 'next/headers'
import { cache } from 'react'

import { getAdminContext } from '@/admin/auth'
import {
  directionFor,
  loadStrings,
  resolveAdminUiLocale,
  adminLabel,
  translateWith,
  type AdminLabelKind,
  type AdminUiLocale,
  type UiDictionary,
  type UiStringKey,
  type UiStringVars,
} from '@/features/uiStrings'

export type AdminUiServer = {
  locale: AdminUiLocale
  dir: 'ltr' | 'rtl'
  source: 'user' | 'browser' | 'default'
  dict: UiDictionary
  t: (key: UiStringKey, vars?: UiStringVars) => string
  /** A collection, global or field label, translated when the language has one. */
  label: (kind: AdminLabelKind, slug: string, fallbackEnglish: string) => string
}

/**
 * The admin language for this request: the signed-in user's own choice, else
 * their browser's Accept-Language, else English. Cached per request so layout,
 * nav and each view share one resolution.
 */
export const getAdminUi = cache(async (): Promise<AdminUiServer> => buildAdminUi((await getAdminContext()).user))

/** The same for a user already looked up (a route handler, where `cache()` does not dedupe). */
export async function buildAdminUi(user: unknown): Promise<AdminUiServer> {
  const stored = (user as { adminLanguage?: string | null } | null)?.adminLanguage ?? null
  const requestHeaders = await headers()
  const resolved = resolveAdminUiLocale({
    stored,
    acceptLanguage: requestHeaders.get('accept-language'),
  })
  const dict = await loadStrings(resolved.locale)
  return {
    locale: resolved.locale,
    dir: directionFor(resolved.locale),
    source: resolved.source,
    dict,
    t: (key, vars) => translateWith(dict, key, vars),
    label: (kind, slug, fallbackEnglish) => adminLabel(kind, slug, fallbackEnglish, { locale: resolved.locale, dict }),
  }
}
