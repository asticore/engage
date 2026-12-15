import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import {
  ADMIN_UI_LOCALES,
  ADMIN_UI_LOCALE_LABELS,
  UI_STRING_SOURCE,
  loadRawStrings,
  type UiStringKey,
} from '@/features/uiStrings'

import {
  InterfaceLanguagesClient,
  type InterfaceLanguageRow,
  type InterfaceLanguageLocale,
} from './InterfaceLanguagesClient'

/**
 * Admin-only reference page: every key of the admin UI reference table against
 * each supported language. Read-only; strings live in src/features/uiStrings.
 *
 * Status per cell:
 *   source      the English source itself
 *   translated  the locale has its own text, different from English
 *   same        the locale has an entry identical to English (often a real gap, sometimes a shared word)
 *   missing     the locale has no entry, so English is shown
 */
export const INTERFACE_LANGUAGES_PAGE_SIZE = 50

export async function InterfaceLanguagesView(props: { searchParams?: Record<string, unknown> } = {}) {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) redirect(adminHref('', await getAdminRoot()))

  const ui = await getAdminUi()
  const raw = await Promise.all(ADMIN_UI_LOCALES.map((code) => loadRawStrings(code)))
  const keys = Object.keys(UI_STRING_SOURCE) as UiStringKey[]

  const sp = props.searchParams ?? {}
  const query = (typeof sp.q === 'string' ? sp.q : '').trim()
  const missingOnly = sp.missing === '1'
  const requestedPage = Math.max(1, Math.floor(Number(typeof sp.page === 'string' ? sp.page : '1')) || 1)

  const allRows: InterfaceLanguageRow[] = keys.map((key) => {
    const english = UI_STRING_SOURCE[key]
    const values: InterfaceLanguageRow['values'] = {}
    ADMIN_UI_LOCALES.forEach((code, index) => {
      const own = raw[index]?.[key]
      if (code === 'en') values[code] = { text: english, status: 'source' }
      else if (!own) values[code] = { text: english, status: 'missing' }
      else if (own === english) values[code] = { text: own, status: 'same' }
      else values[code] = { text: own, status: 'translated' }
    })
    return { key, english, values }
  })

  const needle = query.toLowerCase()
  const matches = allRows.filter((row) => {
    const hasGap = ADMIN_UI_LOCALES.some((code) => row.values[code]?.status === 'missing' || row.values[code]?.status === 'same')
    if (missingOnly && !hasGap) return false
    if (!needle) return true
    if (row.key.toLowerCase().includes(needle) || row.english.toLowerCase().includes(needle)) return true
    return ADMIN_UI_LOCALES.some((code) => (row.values[code]?.text ?? '').toLowerCase().includes(needle))
  })
  const totalPages = Math.max(1, Math.ceil(matches.length / INTERFACE_LANGUAGES_PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  // Only one page of rows goes to the browser: all keys in all languages is several megabytes.
  const rows = matches.slice((page - 1) * INTERFACE_LANGUAGES_PAGE_SIZE, page * INTERFACE_LANGUAGES_PAGE_SIZE)

  const locales: InterfaceLanguageLocale[] = ADMIN_UI_LOCALES.map((code) => ({
    code,
    label: ADMIN_UI_LOCALE_LABELS[code].label,
    native: ADMIN_UI_LOCALE_LABELS[code].native,
  }))

  const coverage: Record<string, number> = {}
  for (const locale of locales) {
    const translated = allRows.filter(
      (row) =>
        row.values[locale.code]?.status === 'translated' ||
        row.values[locale.code]?.status === 'source',
    ).length
    coverage[locale.code] = allRows.length === 0 ? 0 : Math.round((translated / allRows.length) * 100)
  }

  return (
    <InterfaceLanguagesClient
      rows={rows}
      locales={locales}
      coverage={coverage}
      query={query}
      missingOnly={missingOnly}
      page={page}
      totalPages={totalPages}
      totalMatches={matches.length}
      locale={ui.locale}
      dir={ui.dir}
    />
  )
}
