'use client'

import React, { useState } from 'react'

import { serializeStyle } from './editorClipboard'
import { addPreset, applyPresetDesign, loadPresets, removePreset, savePresets, type StylePreset } from './stylePresets'
import './navLibraryPresets.css'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { Tooltip } from '@/components/admin/shared/Tooltip'

/** Save the current block style under a name, then apply or delete saved presets. Apply is one onChange (one undo step). */
export const StylePresets: React.FC<{
  value: object
  onChange: (next: never) => void
  device: 'desktop' | 'tablet' | 'mobile'
}> = ({ value, onChange, device }) => {
  const t = useAdminT()
  const [presets, setPresets] = useState<StylePreset[]>(() => loadPresets())
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)

  const save = () => {
    const ser = serializeStyle(value, device)
    if (!ser || !name.trim()) return
    const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const next = addPreset(presets, name, ser.text, id)
    setPresets(next)
    savePresets(next)
    setName('')
  }
  const apply = (p: StylePreset) => {
    const next = applyPresetDesign(value as Record<string, unknown>, p.text, device)
    if (next) (onChange as (v: Record<string, unknown>) => void)(next)
  }
  const del = (id: string) => {
    const next = removePreset(presets, id)
    setPresets(next)
    savePresets(next)
  }

  return (
    <div className="ve-presets">
      <button type="button" className="ve-presets__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t('ve.lit.sm_style_presets')}{presets.length ? ` (${presets.length})` : ''}
      </button>
      {open && (
        <div className="ve-presets__body">
          <div className="ve-presets__save">
            <input
              className="ve-presets__input"
              aria-label={t('ve.lit.sm_preset_name')}
              placeholder={t('ve.lit.sm_preset_name')}
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save()
              }}
            />
            <button type="button" className="ve-presets__btn" disabled={!name.trim()} onClick={save}>
              {t('ve.lit.sm_save_style_as_preset')}
            </button>
          </div>
          {presets.length === 0 ? (
            <p className="ve-presets__empty">{t('ve.lit.sm_no_saved_presets')}</p>
          ) : (
            <ul className="ve-presets__list">
              {presets.map((p) => (
                <li key={p.id} className="ve-presets__item">
                  <Tooltip text={p.name}><span className="ve-presets__name">{p.name}</span></Tooltip>
                  <button type="button" className="ve-presets__btn" onClick={() => apply(p)} aria-label={t('ve.lit.sm_apply_preset', { name: p.name })}>{t('common.apply')}</button>
                  <button type="button" className="ve-presets__btn" onClick={() => del(p.id)} aria-label={t('ve.lit.sm_delete_preset', { name: p.name })}>{t('common.delete')}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
