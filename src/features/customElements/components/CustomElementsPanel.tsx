'use client'

import React, { useCallback, useEffect, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { CUSTOM_PROP_TYPES, type CustomElementRecord, type CustomPropDef } from '@/lib/customElement'

type Draft = { id: string; name: string; html: string; css: string; js: string; propsText: string; icon: string; ack: boolean }

const blank = (): Draft => ({ id: '', name: '', html: '', css: '', js: '', propsText: '', icon: '', ack: false })
const toDraft = (e: CustomElementRecord): Draft => ({ id: e.id, name: e.name, html: e.html, css: e.css, js: e.js, propsText: e.props.map((p) => [p.key, p.label, p.type, p.default].join(' | ')).join('\n'), icon: e.icon, ack: false })

/** One prop per line "key | label | type | default"; unknown types fall back to text on the server. */
export function parsePropsText(text: string): CustomPropDef[] {
  return text.split('\n').flatMap((line) => {
    const [key, label, type, ...rest] = line.split('|').map((s) => s.trim())
    if (!key) return []
    return [{ key, label: label || key, type: ((CUSTOM_PROP_TYPES as readonly string[]).includes(type) ? type : 'text') as CustomPropDef['type'], default: rest.join('|') }]
  })
}

/** Admin screen: build, export and import custom elements. Administrators only (the API refuses anyone else). */
export const CustomElementsPanel: React.FC = () => {
  const t = useAdminT()
  const [elements, setElements] = useState<CustomElementRecord[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin-custom-elements')
    const data = (await res.json().catch((): null => null)) as { elements?: CustomElementRecord[]; error?: string } | null
    if (!res.ok) return setMessage(data?.error ?? '')
    setElements(data?.elements ?? [])
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const post = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/admin-custom-elements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const data = (await res.json().catch((): null => null)) as { error?: string; elements?: CustomElementRecord[] } | null
    if (!res.ok) {
      setMessage(data?.error ?? '')
      return false
    }
    setElements(data?.elements ?? [])
    return true
  }
  const save = async () => {
    if (!draft) return
    const ok = await post({ action: 'save', id: draft.id || undefined, name: draft.name, html: draft.html, css: draft.css, js: draft.js, props: parsePropsText(draft.propsText), icon: draft.icon, acknowledgeRisk: draft.ack })
    if (ok) {
      setDraft(null)
      setMessage(t('customElement.saved'))
    }
  }
  const importFile = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    if (await post({ action: 'import', file: text, acknowledgeRisk: true })) setMessage(t('customElement.saved'))
  }
  const field = (label: string, key: 'name' | 'html' | 'css' | 'js' | 'propsText' | 'icon', rows = 0) => (
    <label>{label}<br />
      {rows ? <textarea rows={rows} value={draft?.[key] ?? ''} onChange={(e) => setDraft({ ...(draft as Draft), [key]: e.target.value })} style={{ width: '100%', fontFamily: 'monospace' }} /> : <input type="text" value={draft?.[key] ?? ''} onChange={(e) => setDraft({ ...(draft as Draft), [key]: e.target.value })} />}
    </label>
  )

  return (
    <div style={{ display: 'grid', gap: '1rem', maxWidth: '56rem' }}>
      {message && <p role="status">{message}</p>}
      {!draft && (
        <>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setDraft(blank())}>{t('common.addNew')}</button>
            <label>{t('customElement.import')}{' '}<input type="file" accept="application/json,.json" onChange={(e) => void importFile(e.target.files?.[0])} /></label>
          </div>
          {elements.length === 0 && <p>{t('customElement.empty')}</p>}
          {elements.map((e) => (
            <div key={e.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <strong>{e.name}</strong>
              <button type="button" onClick={() => setDraft(toDraft(e))}>{t('common.edit')}</button>
              <a href={`/api/admin-custom-elements?export=${encodeURIComponent(e.id)}`}>{t('customElement.export')}</a>
              <button type="button" onClick={() => void post({ action: 'delete', id: e.id })}>{t('common.delete')}</button>
            </div>
          ))}
        </>
      )}
      {draft && (
        <form onSubmit={(e) => { e.preventDefault(); void save() }} style={{ display: 'grid', gap: '0.75rem' }}>
          {field(t('customElement.name'), 'name')}
          {field('HTML', 'html', 8)}
          {field('CSS', 'css', 6)}
          <p role="alert"><strong>{t('customElement.riskNotice')}</strong></p>
          {field('JavaScript', 'js', 8)}
          <label><input type="checkbox" checked={draft.ack} onChange={(e) => setDraft({ ...draft, ack: e.target.checked })} /> {t('customElement.riskAck')}</label>
          {field(t('customElement.props'), 'propsText', 4)}
          {field('Icon', 'icon')}
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button type="submit" disabled={!draft.name.trim() || (draft.js.trim() !== '' && !draft.ack)}>{t('common.save')}</button>
            <button type="button" onClick={() => setDraft(null)}>{t('common.cancel')}</button>
          </div>
        </form>
      )}
    </div>
  )
}
