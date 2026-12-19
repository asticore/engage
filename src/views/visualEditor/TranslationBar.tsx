import React from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { Tooltip } from '@/components/admin/shared/Tooltip'

/**
 * The language dropdown and the per-language progress chips in the builder's
 * top bar. A chip switches the canvas to that language (it is not a link). Shown only when multilingual is on with more than one active
 * language, so a single-language site sees exactly the bar it always had.
 */

export type TranslationBarLocale = { code: string; label: string }
export type TranslationBarProgress = { code: string; label: string; approved: number; total: number; href?: string }

export function TranslationBar({
  defaultLocale,
  defaultLabel,
  targets,
  selected,
  progress,
  onSelect,
}: {
  defaultLocale: string
  defaultLabel: string
  targets: TranslationBarLocale[]
  /** The language being edited: the default locale, or one of the targets. */
  selected: string
  progress: TranslationBarProgress[]
  onSelect: (code: string) => void
}): React.ReactElement {
  const t = useAdminT()
  return (
    <div className="ve-translation-bar" role="group" aria-label={t('ve.lang.group')}>
      <label className="ve-translation-bar__label">
        <span className="ve-translation-bar__sr">{t('ve.lang.editing')}</span>
        {/* The closed control shows the short code (EN-AU) so it never cuts off; the open list shows full names. */}
        <span className="ve-translation-bar__pick">
          <span className="ve-translation-bar__code" aria-hidden="true">
            {selected.toUpperCase()}
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <select
            className="ve-translation-bar__select"
            value={selected}
            onChange={(event) => onSelect(event.target.value)}
            data-testid="visual-editor-language"
          >
            <option value={defaultLocale}>{t('ve.lang.defaultOption', { label: defaultLabel })}</option>
            {targets.map((locale) => (
              <option key={locale.code} value={locale.code}>
                {locale.label}
              </option>
            ))}
          </select>
        </span>
      </label>
      {progress.map((chip) => (
        <Tooltip text={t('ve.lang.chipTitle', { label: chip.label, approved: chip.approved, total: chip.total })} key={chip.code}><button
          type="button"
          className={`ve-translation-bar__chip${chip.code === selected ? ' ve-translation-bar__chip--active' : ''}`}
          aria-pressed={chip.code === selected}
          onClick={() => onSelect(chip.code)}
          data-locale={chip.code}
          data-approved={chip.approved}
          data-total={chip.total}
        >
          {t('ve.lang.chipText', { code: chip.code.split('-')[0].toUpperCase(), approved: chip.approved, total: chip.total })}
        </button></Tooltip>
      ))}
    </div>
  )
}

export const TRANSLATION_BAR_CSS = `
.ve-translation-bar__pick { position: relative; display: inline-flex; align-items: center; }
.ve-translation-bar__code { display: inline-flex; align-items: center; gap: 4px; min-height: 30px; padding: 3px 8px; border-radius: 6px; border: 1px solid var(--theme-elevation-200, #d4d4d8); font-size: 13px; font-weight: 600; letter-spacing: 0.02em; white-space: nowrap; pointer-events: none; }
.ve-translation-bar__pick .ve-translation-bar__select { position: absolute; inset: 0; width: 100%; max-width: none; opacity: 0; cursor: pointer; }
.ve-translation-bar__pick:focus-within .ve-translation-bar__code { outline: 2px solid currentColor; outline-offset: 2px; }
.ve-translation-bar { display: inline-flex; align-items: center; gap: 6px; margin-right: 8px; }
.ve-translation-bar__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.ve-translation-bar__select { font: inherit; font-size: 13px; padding: 3px 6px; border-radius: 6px; border: 1px solid var(--theme-elevation-200, #d4d4d8); background: var(--theme-bg, #fff); color: inherit; }
.ve-translation-bar__chip { font-size: 12px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--theme-elevation-200, #d4d4d8); color: inherit; text-decoration: none; white-space: nowrap; }
.ve-translation-bar__chip { background: transparent; cursor: pointer; font: inherit; }
.ve-translation-bar__chip:hover { border-color: var(--theme-success-500, #16a34a); }
.ve-translation-bar__chip--active { border-color: var(--theme-success-500, #16a34a); background: var(--theme-elevation-100, #f4f4f5); font-weight: 600; }
`
