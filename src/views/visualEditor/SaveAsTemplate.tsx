'use client'

import React, { useEffect, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { makeParametric, PARAM_TYPES, PARAMS_ELEMENT, type ParamRow, type ParamType } from '@/lib/sectionParams'
import type { SectionNode } from '@/lib/sectionTree'

import { TEMPLATES_CHANGED_EVENT } from './TemplateBrowser'
import { TEMPLATE_CATEGORY_OPTIONS, type TemplateKind } from './templatePresets'
import { stripEditorIds } from './treeOps'

/**
 * The "Save as template" dialog: stores the whole page, or the selected top-level section, as a Page Template
 * (kind + category) so it shows up under "My templates" in the Templates tab. Editor ids and section locks are
 * not copied: the saved copy gets fresh ids whenever it is inserted.
 *
 * "Reusable section with inputs" (Task 13 / 32c) saves the selection as a reusable section instead: each input row
 * names a text, link, image, colour, number or choice that is in the section now, and every place that exact value
 * appears becomes {{param:key}}. Each use then sets its own values; a layout change in the source updates every use.
 */
export const SaveAsTemplateDialog: React.FC<{
  pageBlocks: SectionNode[]
  /** The selected top-level section, when there is one. */
  selectedSection?: SectionNode
  defaultName?: string
  onClose: () => void
  onSaved: () => void
}> = ({ pageBlocks, selectedSection, defaultName, onClose, onSaved }) => {
  const t = useAdminT()
  const [scope, setScope] = useState<'section' | 'page'>(selectedSection ? 'section' : 'page')
  const [kind, setKind] = useState<TemplateKind>(selectedSection ? 'section' : 'page')
  const [name, setName] = useState(defaultName || '')
  const [category, setCategory] = useState<string>('other')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asReusable, setAsReusable] = useState(false)
  const [rows, setRows] = useState<ParamRow[]>([{ key: '', label: '', type: 'text', find: '' }])
  const setRow = (i: number, patch: Partial<ParamRow>) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  // Escape closes the dialog, like the other editor dialogs.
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

  const chooseScope = (next: 'section' | 'page') => {
    setScope(next)
    setKind(next)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError(t('ve.lit.sm_give_example_name'))
      return
    }
    const source = scope === 'section' && selectedSection ? [selectedSection] : pageBlocks
    if (source.length === 0) {
      setError(t('ve.lit.sm_nothing_to_save'))
      return
    }
    let endpoint = '/api/page-templates'
    let payload: Record<string, unknown> = { name: trimmed, kind, category, blocks: stripEditorIds(source) }
    if (asReusable) {
      const used = rows.filter((r) => r.key.trim() !== '')
      if (used.length === 0) {
        setError(t('ve.lit.sm_add_one_input'))
        return
      }
      const made = makeParametric(stripEditorIds(source), used)
      if (made.decls.length === 0) {
        setError(t('ve.lit.sm_input_key_rules'))
        return
      }
      const missing = made.decls.filter((d) => !made.replaced[d.key])
      if (missing.length > 0 && used.some((r) => r.find?.trim())) {
        setError(t('ve.lit.sm_not_found_in_section', { names: missing.map((d) => d.label).join(', ') }))
        return
      }
      endpoint = '/api/reusable-sections'
      payload = {
        name: trimmed,
        description: 'Reusable section with inputs',
        blocks: [{ blockType: 'element', elementType: PARAMS_ELEMENT, props: { params: made.decls } }, ...(made.blocks as SectionNode[])],
      }
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.status === 401 || res.status === 403) throw new Error(t('ve.lit.sm_no_permission_save'))
      if (!res.ok) {
        const json = (await res.json().catch((): null => null)) as { errors?: Array<{ message?: string }> } | null
        throw new Error(json?.errors?.[0]?.message || t('ve.lit.sm_example_not_saved_status', { status: res.status }))
      }
      window.dispatchEvent(new CustomEvent(TEMPLATES_CHANGED_EVENT))
      onSaved()
    } catch (err) {
      setError((err as Error)?.message || t('ve.lit.sm_example_not_saved'))
      setBusy(false)
    }
  }

  return (
    <div className="ve-modal-overlay" role="presentation" onClick={onClose}>
      <div className="ve-modal ve-tpl-dialog" role="dialog" aria-modal="true" aria-labelledby="ve-tpl-dialog-title" onClick={(e) => e.stopPropagation()}>
        <div className="ve-modal__header">
          <strong id="ve-tpl-dialog-title">{t('ve.lit.sm_save_as_example')}</strong>
          <button type="button" className="ve-btn ve-btn--ghost ve-btn--icon" aria-label={t('common.close')} onClick={onClose}>
            x
          </button>
        </div>
        <form className="ve-modal__body ve-tpl-dialog__form" onSubmit={submit}>
          <p className="ve-tpl-dialog__desc">{t('ve.sec.saveDesc')}</p>
          {selectedSection && (
            <label>
              {t('ve.lit.sm_what_to_save')}
              <select value={scope} onChange={(e) => chooseScope(e.target.value as 'section' | 'page')}>
                <option value="section">{t('ve.lit.sm_the_selected_section')}</option>
                <option value="page">{t('ve.lit.sm_the_whole_page')}</option>
              </select>
            </label>
          )}
          <label>
            {t('ve.form.name')}
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={120} />
          </label>
          <label>
            <input type="checkbox" checked={asReusable} onChange={(e) => setAsReusable(e.target.checked)} /> {t('ve.lit.sm_save_as_reusable')}
          </label>
          {asReusable && (
            <fieldset className="ve-tpl-dialog__params">
              <legend>{t('ve.lit.sm_inputs_legend')}</legend>
              {rows.map((row, i) => (
                <div key={i} className="ve-col-row__custom">
                  <input type="text" value={row.key} placeholder={t('ve.lit.sm_input_key_placeholder')} aria-label={t('ve.lit.sm_input_n_key', { n: i + 1 })} maxLength={32} onChange={(e) => setRow(i, { key: e.target.value })} />
                  <input type="text" value={row.label ?? ''} placeholder={t('ve.lit.sm_label_placeholder')} aria-label={t('ve.lit.sm_input_n_label', { n: i + 1 })} maxLength={60} onChange={(e) => setRow(i, { label: e.target.value })} />
                  <select value={row.type} aria-label={t('ve.lit.sm_input_n_type', { n: i + 1 })} onChange={(e) => setRow(i, { type: e.target.value as ParamType })}>
                    {PARAM_TYPES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <input type="text" value={row.find ?? ''} placeholder={t('ve.lit.sm_value_in_section_now')} aria-label={t('ve.lit.sm_input_n_current_value', { n: i + 1 })} onChange={(e) => setRow(i, { find: e.target.value })} />
                  {row.type === 'choice' && <input type="text" value={row.choices ?? ''} placeholder={t('ve.lit.sm_choices_comma_separated')} aria-label={t('ve.lit.sm_input_n_choices', { n: i + 1 })} onChange={(e) => setRow(i, { choices: e.target.value })} />}
                  <button type="button" className="ve-btn ve-btn--ghost" aria-label={t('ve.lit.sm_remove_input_n', { n: i + 1 })} onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}>
                    x
                  </button>
                </div>
              ))}
              {rows.length < 12 && (
                <button type="button" className="ve-btn" onClick={() => setRows((prev) => [...prev, { key: '', label: '', type: 'text', find: '' }])}>
                  {t('ve.lit.sm_add_input')}
                </button>
              )}
            </fieldset>
          )}
          <label>
            {t('translations.colType')}
            <select value={kind} onChange={(e) => setKind(e.target.value as TemplateKind)}>
              <option value="section">{t('ve.lit.sm_section_option')}</option>
              <option value="page">{t('ve.lit.sm_page_option')}</option>
            </select>
          </label>
          <label>
            {t('label.singular.categories')}
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {TEMPLATE_CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p className="ve-error" role="alert">
              {error}
            </p>
          )}
          <div className="ve-tpl-dialog__actions">
            <button type="button" className="ve-btn" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="ve-btn ve-btn--primary" disabled={busy}>
              {busy ? t('ve.lit.sm_saving') : t('ve.lit.sm_save_example')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
