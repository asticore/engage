'use client'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { UiStringKey } from '@/features/uiStrings'

export type InterfaceLanguageStatus = 'source' | 'translated' | 'same' | 'missing'

export type InterfaceLanguageRow = {
  key: UiStringKey
  english: string
  values: Record<string, { text: string; status: InterfaceLanguageStatus }>
}

export type InterfaceLanguageLocale = { code: string; label: string; native: string }

const STATUS_STYLE: Record<InterfaceLanguageStatus, React.CSSProperties> = {
  source: {},
  translated: {},
  same: { background: 'rgba(217, 119, 6, 0.18)' },
  missing: { background: 'rgba(220, 38, 38, 0.18)' },
}

export function InterfaceLanguagesClient({
  rows,
  locales,
  coverage,
  dir,
  query,
  missingOnly,
  page,
  totalPages,
  totalMatches,
}: {
  rows: InterfaceLanguageRow[]
  locales: InterfaceLanguageLocale[]
  coverage: Record<string, number>
  locale: string
  dir: 'ltr' | 'rtl'
  query: string
  missingOnly: boolean
  page: number
  totalPages: number
  totalMatches: number
}) {
  const t = useAdminT()
  const visible = rows
  const pageHref = (target: number): string => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (missingOnly) params.set('missing', '1')
    if (target > 1) params.set('page', String(target))
    const qs = params.toString()
    return qs ? `?${qs}` : '?'
  }

  return (
    <div className="interface-languages" dir={dir} style={{ display: 'grid', gap: 16 }}>
      <header>
        <h1>{t('interfaceLanguages.title')}</h1>
        <p style={{ maxWidth: 720 }}>{t('interfaceLanguages.description')}</p>
      </header>

      <form method="get" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <input
          aria-label={t('interfaceLanguages.search')}
          defaultValue={query}
          name="q"
          placeholder={t('interfaceLanguages.search')}
          type="search"
        />
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input defaultChecked={missingOnly} name="missing" type="checkbox" value="1" />
          {t('interfaceLanguages.missingOnly')}
        </label>
        <button type="submit">{t('interfaceLanguages.search')}</button>
      </form>

      <ul
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          listStyle: 'none',
          padding: 0,
          margin: 0,
        }}
        aria-label={t('interfaceLanguages.coverage')}
      >
        {locales.map((locale) => (
          <li
            key={locale.code}
            style={{
              border: '1px solid currentColor',
              borderRadius: 6,
              padding: '2px 8px',
              fontSize: 12,
            }}
          >
            {locale.native} ({locale.code}): {t('interfaceLanguages.coverage')}{' '}
            {coverage[locale.code] ?? 0}%
          </li>
        ))}
      </ul>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', fontSize: 13, minWidth: '100%' }}>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'start', padding: 6 }}>
                {t('interfaceLanguages.keyColumn')}
              </th>
              <th scope="col" style={{ textAlign: 'start', padding: 6 }}>
                {t('interfaceLanguages.englishColumn')}
              </th>
              {locales.map((locale) => (
                <th
                  key={locale.code}
                  scope="col"
                  lang={locale.code}
                  style={{ textAlign: 'start', padding: 6 }}
                >
                  {locale.native}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.key} style={{ borderTop: '1px solid rgba(127,127,127,0.25)' }}>
                <td style={{ padding: 6, fontFamily: 'monospace' }}>{row.key}</td>
                <td style={{ padding: 6 }}>{row.english}</td>
                {locales.map((locale) => {
                  const cell = row.values[locale.code]
                  if (!cell) return <td key={locale.code} style={{ padding: 6 }} />
                  return (
                    <td
                      key={locale.code}
                      lang={locale.code}
                      data-status={cell.status}
                      style={{ padding: 6, ...STATUS_STYLE[cell.status] }}
                    >
                      {cell.text}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 ? <p>{t('interfaceLanguages.noMatches')}</p> : null}
      </div>
      {totalPages > 1 ? (
        <nav aria-label="Pages" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {page > 1 ? <a href={pageHref(page - 1)}>&lt;</a> : null}
          <span>
            {page} / {totalPages} ({totalMatches})
          </span>
          {page < totalPages ? <a href={pageHref(page + 1)}>&gt;</a> : null}
        </nav>
      ) : null}
    </div>
  )
}

export default InterfaceLanguagesClient
