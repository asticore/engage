'use client'

import React, { useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import { MediaPicker } from './MediaPicker'
import {
  descriptionHint,
  sanitiseSlug,
  titleHint,
  validatePageSettings,
  type LengthHint,
  type PageSettings,
  type PageSettingsAvailability,
} from './pageSettings'

import './pageSettings.css'

/**
 * The "Page" section of the Settings tab. Controlled: the editor owns the values and folds the changes
 * into its normal save (same PATCH, same dirty tracking).
 */
type Props = {
  value: PageSettings
  available: PageSettingsAvailability
  onChange: (next: PageSettings) => void
}

const Hint: React.FC<{ hint: LengthHint }> = ({ hint }) => (
  <small className={`ve-ps__hint${hint.level === 'long' ? ' ve-ps__hint--long' : ''}`} role={hint.level === 'long' ? 'alert' : undefined}>
    {hint.text}
  </small>
)

export const PageSettingsPanel: React.FC<Props> = ({ value, available, onChange }) => {
  const [picker, setPicker] = useState(false)
  const [thumb, setThumb] = useState<string | null>(null)
  const t = useAdminT()
  const set = <K extends keyof PageSettings>(key: K, v: PageSettings[K]) => onChange({ ...value, [key]: v })
  const errors = validatePageSettings(value, available)

  return (
    <section className="ve-page-settings" aria-label={t('ve.finder.pageSettings')}>
      <h3>{t('label.singular.pages')}</h3>
      <label className="ve-ps__field">
        <span>{t('label.field.title')}</span>
        <input type="text" value={value.title} onChange={(e) => set('title', e.target.value)} />
      </label>
      {available.slug && (
        <label className="ve-ps__field">
          <span>{t('label.field.slug')}</span>
          <input type="text" value={value.slug} onChange={(e) => set('slug', sanitiseSlug(e.target.value))} />
        </label>
      )}
      {available.status && (
        <label className="ve-ps__field">
          <span>{t('label.field.status')}</span>
          <select value={value.status} onChange={(e) => set('status', e.target.value === 'published' ? 'published' : 'draft')}>
            <option value="draft">{t('status.draft')}</option>
            <option value="published">{t('status.published')}</option>
          </select>
        </label>
      )}
      {available.seo && (
        <>
          <label className="ve-ps__field">
            <span>{t('ve.x.pageSettings.seoTitle')}</span>
            <input type="text" value={value.metaTitle} onChange={(e) => set('metaTitle', e.target.value)} />
            <Hint hint={titleHint(value.metaTitle)} />
          </label>
          <label className="ve-ps__field">
            <span>{t('ve.x.pageSettings.seoMetaDescription')}</span>
            <textarea rows={3} value={value.metaDescription} onChange={(e) => set('metaDescription', e.target.value)} />
            <Hint hint={descriptionHint(value.metaDescription)} />
          </label>
          <div className="ve-ps__field">
            <span>{t('ve.x.pageSettings.socialImage')}</span>
            {value.ogImage !== null && <small> {t('ve.x.pageSettings.mediaId', { id: value.ogImage })}</small>}
            {thumb && value.ogImage !== null && <img src={thumb} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: 96 }} />}
            <div className="ve-ps__row">
              <button type="button" onClick={() => setPicker(true)}>
                {value.ogImage === null ? t('ve.lit.fp_choose_image') : t('ve.x.pageSettings.changeImage')}
              </button>
              {value.ogImage !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setThumb(null)
                    set('ogImage', null)
                  }}
                >
                  {t('common.remove')}
                </button>
              )}
            </div>
          </div>
          {picker && (
            <MediaPicker
              onClose={() => setPicker(false)}
              onSelect={(id, doc) => {
                setThumb(doc.url || null)
                onChange({ ...value, ogImage: id })
                setPicker(false)
              }}
            />
          )}
          <label className="ve-ps__check">
            <input type="checkbox" checked={value.noIndex} onChange={(e) => set('noIndex', e.target.checked)} /> {t('ve.x.pageSettings.hideFromSearch')}
          </label>
        </>
      )}
      {errors.map((message) => (
        <p key={message} className="ve-error" role="alert">
          {message}
        </p>
      ))}
    </section>
  )
}
