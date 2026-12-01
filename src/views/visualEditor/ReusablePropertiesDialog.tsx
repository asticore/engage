'use client'

import React, { useEffect, useMemo, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { addParamsToBlocks, findParamDecls, listExposableValues, MAX_PARAMS, PARAM_TYPES, removeParamFromBlocks, type ParamRow, type ParamType } from '@/lib/sectionParams'
import type { SectionNode } from '@/lib/sectionTree'

/**
 * Properties of a reusable section (Task 15 / 34h3), edited on the section itself. Pick a value that is in the
 * section now, give it a key, label and type: it becomes a property each use can set (the use shows a Properties
 * box with a Reset button). Styles stay shared. Removing a property puts its default back in the section.
 */
export const ReusablePropertiesDialog: React.FC<{
  blocks: SectionNode[]
  onApply: (change: (prev: SectionNode[]) => SectionNode[]) => void
  onClose: () => void
}> = ({ blocks, onApply, onClose }) => {
  const t = useAdminT()
  const [rows, setRows] = useState<ParamRow[]>([{ key: '', label: '', type: 'text', find: '' }])
  const decls = useMemo(() => findParamDecls(blocks), [blocks])
  const values = useMemo(() => listExposableValues(blocks), [blocks])
  const setRow = (i: number, patch: Partial<ParamRow>) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const used = rows.filter((r) => r.key.trim() !== '' && (r.find ?? '').trim() !== '')
    if (used.length === 0) return
    onApply((prev) => addParamsToBlocks(prev as unknown as Record<string, unknown>[], used).blocks as unknown as SectionNode[])
    setRows([{ key: '', label: '', type: 'text', find: '' }])
  }

  return (
    <div className="ve-modal-overlay" role="presentation" onClick={onClose}>
      <div className="ve-modal ve-tpl-dialog" role="dialog" aria-modal="true" aria-labelledby="ve-rprops-title" onClick={(e) => e.stopPropagation()}>
        <div className="ve-modal__header">
          <strong id="ve-rprops-title">{t('reusable.props.title')}</strong>
          <button type="button" className="ve-btn ve-btn--ghost ve-btn--icon" aria-label={t('common.close')} onClick={onClose}>
            x
          </button>
        </div>
        <form className="ve-modal__body ve-tpl-dialog__form" onSubmit={add}>
          <p className="ve-panel__hint">{t('reusable.props.hint')}</p>
          {decls.map((d) => (
            <div key={d.key} className="ve-col-row__custom">
              <span>
                <strong>{d.label}</strong> ({d.key}, {t(`reusable.props.type.${d.type}`)}) {d.default !== undefined ? `= ${d.default}` : ''}
              </span>
              <button type="button" className="ve-btn ve-btn--ghost" onClick={() => onApply((prev) => removeParamFromBlocks(prev as unknown as Record<string, unknown>[], d.key) as unknown as SectionNode[])}>
                {t('reusable.props.remove')}
              </button>
            </div>
          ))}
          {decls.length < MAX_PARAMS && (
            <fieldset className="ve-tpl-dialog__params">
              <legend>{t('reusable.props.add')}</legend>
              <datalist id="ve-rprops-values">
                {values.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {rows.map((row, i) => (
                <div key={i} className="ve-col-row__custom">
                  <input type="text" list="ve-rprops-values" value={row.find ?? ''} placeholder={t('reusable.props.current')} aria-label={t('reusable.props.current')} onChange={(e) => setRow(i, { find: e.target.value })} />
                  <input type="text" value={row.key} placeholder={t('reusable.props.key')} aria-label={t('reusable.props.key')} maxLength={32} onChange={(e) => setRow(i, { key: e.target.value })} />
                  <input type="text" value={row.label ?? ''} placeholder={t('reusable.props.label')} aria-label={t('reusable.props.label')} maxLength={60} onChange={(e) => setRow(i, { label: e.target.value })} />
                  <select value={row.type} aria-label={t('reusable.props.typeLabel')} onChange={(e) => setRow(i, { type: e.target.value as ParamType })}>
                    {PARAM_TYPES.map((p) => (
                      <option key={p} value={p}>
                        {t(`reusable.props.type.${p}`)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <button type="submit" className="ve-btn ve-btn--primary">
                {t('reusable.props.add')}
              </button>
            </fieldset>
          )}
          <div className="ve-tpl-dialog__actions">
            <button type="button" className="ve-btn" onClick={onClose}>
              {t('common.close')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
