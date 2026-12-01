'use client'

import React, { useCallback, useEffect, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import { CONDITION_KINDS } from '../conditions'
import type { ProductTemplate } from '../resolve'

type Draft = { id: string; name: string; kind: (typeof CONDITION_KINDS)[number]; value: string; pageId: string; css: string; sort: string; enabled: boolean }
type PageChoice = { label: string; value: string }

const blank = (): Draft => ({ id: '', name: '', kind: 'product', value: '', pageId: '', css: '', sort: '0', enabled: true })
const toDraft = (t: ProductTemplate): Draft => ({ id: t.id, name: t.name, kind: t.condition?.kind ?? 'product', value: t.condition?.value ?? '', pageId: t.pageId ? String(t.pageId) : '', css: t.css, sort: String(t.sort), enabled: t.enabled })

/** Admin screen: product templates (a page layout and CSS for one product, category or tag). Administrators only. */
export const ProductTemplatesPanel: React.FC = () => {
  const t = useAdminT()
  const [templates, setTemplates] = useState<ProductTemplate[]>([])
  const [pages, setPages] = useState<PageChoice[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin-product-templates')
    const data = (await res.json().catch((): null => null)) as { templates?: ProductTemplate[]; error?: string } | null
    if (!res.ok) return setMessage(data?.error ?? '')
    setTemplates(data?.templates ?? [])
    const list = (await fetch('/api/pages?limit=300&depth=0&sort=title').then((r) => r.json()).catch((): null => null)) as { docs?: Array<{ id: number; title?: string }> } | null
    setPages((list?.docs ?? []).map((d) => ({ label: d.title || `Page ${d.id}`, value: String(d.id) })))
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const post = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/admin-product-templates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const data = (await res.json().catch((): null => null)) as { error?: string; templates?: ProductTemplate[] } | null
    if (!res.ok) return setMessage(data?.error ?? '') as unknown as boolean
    setTemplates(data?.templates ?? [])
    return true
  }
  const save = async () => {
    if (!draft) return
    if (await post({ action: 'save', id: draft.id || undefined, name: draft.name, condition: { kind: draft.kind, value: draft.value }, pageId: Number(draft.pageId), css: draft.css, sort: Number(draft.sort), enabled: draft.enabled })) {
      setDraft(null)
      setMessage(t('customElement.saved'))
    }
  }

  return (
    <div style={{ display: 'grid', gap: '1rem', maxWidth: '48rem' }}>
      {message && <p role="status">{message}</p>}
      {!draft && (
        <>
          <button type="button" onClick={() => setDraft(blank())} style={{ justifySelf: 'start' }}>{t('common.addNew')}</button>
          {templates.length === 0 && <p>{t('productTemplate.empty')}</p>}
          {templates.map((tpl) => (
            <div key={tpl.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <strong>{tpl.name}</strong>
              <span>{tpl.condition ? `${t(`productTemplate.kind.${tpl.condition.kind}` as never)}: ${tpl.condition.value}` : ''}</span>
              <button type="button" onClick={() => setDraft(toDraft(tpl))}>{t('common.edit')}</button>
              <button type="button" onClick={() => void post({ action: 'delete', id: tpl.id })}>{t('common.delete')}</button>
            </div>
          ))}
        </>
      )}
      {draft && (
        <form onSubmit={(e) => { e.preventDefault(); void save() }} style={{ display: 'grid', gap: '0.75rem' }}>
          <label>{t('customElement.name')}<br /><input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
          <label>{t('productTemplate.match')}<br />
            <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Draft['kind'] })}>
              {CONDITION_KINDS.map((k) => <option key={k} value={k}>{t(`productTemplate.kind.${k}` as never)}</option>)}
            </select>
          </label>
          <label>{t('productTemplate.value')}<br /><input type="text" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></label>
          <label>{t('productTemplate.page')}<br />
            <select value={draft.pageId} onChange={(e) => setDraft({ ...draft, pageId: e.target.value })}>
              <option value="" />
              {pages.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
          <label>CSS<br /><textarea rows={6} value={draft.css} onChange={(e) => setDraft({ ...draft, css: e.target.value })} style={{ width: '100%', fontFamily: 'monospace' }} /></label>
          <label><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} /> {t('productTemplate.enabled')}</label>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button type="submit" disabled={!draft.name.trim() || !draft.value.trim() || !draft.pageId}>{t('common.save')}</button>
            <button type="button" onClick={() => setDraft(null)}>{t('common.cancel')}</button>
          </div>
        </form>
      )}
    </div>
  )
}
