'use client'

import React, { useEffect, useState } from 'react'

import { applyEffect, applySkeleton, currentEffect, currentSkeleton, effectById, EFFECT_CATALOG, readEffectOptions, SKELETON_SHAPES } from '@/features/effects/catalog'
import { readSuggestedEffect } from '@/features/effects/suggested'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

/**
 * Effects picker for the Design panel: choose an Spark effect and set its options. It writes the effect's `spark-` class
 * into the CSS classes field and the options into Custom attributes, so the two fields below stay the source of truth.
 */
export const EffectsPicker: React.FC<{
  cssClasses: string | undefined
  customAttrs: string | undefined
  onChange: (next: { cssClasses: string | undefined; customAttrs: string | undefined }) => void
}> = ({ cssClasses, customAttrs, onChange }) => {
  const t = useAdminT()
  const effect = currentEffect(cssClasses)
  // Suggested by the style picks in Theming; applied only when the owner presses Apply.
  const [suggested, setSuggested] = useState<string | null>(null)
  useEffect(() => setSuggested(readSuggestedEffect()), [])
  const suggestion = suggested && suggested !== effect?.id ? effectById(suggested) : undefined
  const values = effect ? readEffectOptions(effect, customAttrs) : {}
  const groups = [...new Set(EFFECT_CATALOG.map((e) => e.group))]
  const setOption = (attr: string, value: string) => onChange(applyEffect({ cssClasses, customAttrs }, effect?.id ?? null, { ...values, [attr]: value }))

  return (
    <div className="ve-row">
      <label className="ve-row__label" htmlFor="ve-effect-picker">{t('ve.x.effectsPicker.effect')}</label>
      <select
        id="ve-effect-picker"
        value={effect?.id ?? ''}
        onChange={(e) => onChange(applyEffect({ cssClasses, customAttrs }, e.target.value || null))}
      >
        <option value="">{t('ve.lit.fs_none')}</option>
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {EFFECT_CATALOG.filter((e) => e.group === group).map((e) => (
              <option key={e.id} value={e.id}>{e.label}</option>
            ))}
          </optgroup>
        ))}
      </select>
      {suggestion && (
        <p className="ve-row__help">
          {t('ve.x.effectsPicker.suggested', { label: suggestion.label })}{' '}
          <button type="button" className="ve-btn" onClick={() => onChange(applyEffect({ cssClasses, customAttrs }, suggestion.id))}>{t('common.apply')}</button>
        </p>
      )}
      {effect && <p className="ve-row__help">{effect.help} {t('ve.x.effectsPicker.addsClass', { className: effect.className })}</p>}
      {effect?.options.map((option) => (
        <div key={option.attr} className="ve-row">
          <label className="ve-row__label">{option.label}</label>
          {option.type === 'select' ? (
            <select value={values[option.attr] ?? ''} onChange={(e) => setOption(option.attr, e.target.value)}>
              <option value="">{t('dp.opt.default')}</option>
              {option.values?.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          ) : option.type === 'boolean' ? (
            <input type="checkbox" checked={values[option.attr] === 'true'} onChange={(e) => setOption(option.attr, e.target.checked ? 'true' : '')} />
          ) : (
            <input type={option.type === 'number' ? 'number' : 'text'} value={values[option.attr] ?? ''} placeholder={option.placeholder} onChange={(e) => setOption(option.attr, e.target.value)} />
          )}
        </div>
      ))}
      <div className="ve-row">
        <label className="ve-row__label" htmlFor="ve-skeleton-picker">{t('ve.x.effectsPicker.skeleton')}</label>
        <select id="ve-skeleton-picker" value={currentSkeleton(cssClasses)} onChange={(e) => onChange({ cssClasses: applySkeleton(cssClasses, e.target.value), customAttrs })}>
          <option value="">{t('ve.lit.fs_none')}</option>
          {SKELETON_SHAPES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        <p className="ve-row__help">{t('ve.x.effectsPicker.skeletonHelp')}</p>
      </div>
    </div>
  )
}
