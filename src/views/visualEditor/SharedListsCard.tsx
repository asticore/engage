'use client'

import React, { useEffect, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { itemsToText, type Datasource } from '@/features/datasources/core'

/** Shared option lists (Task 15, 34h5): edit a list once, every form field that names it follows. */
export const SharedListsCard: React.FC = () => {
  const t = useAdminT()
  const [lists, setLists] = useState<Datasource[]>([])
  const [slug, setSlug] = useState('')
  const [label, setLabel] = useState('')
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const r = await fetch('/api/admin-datasources', { cache: 'no-store' })
      if (r.ok) setLists(((await r.json()) as { lists: Datasource[] }).lists)
    } catch {
      setMsg(t('ve.lit.sm_could_not_load_the_lists'))
    }
  }
  useEffect(() => { void load() }, [])

  const post = async (payload: Record<string, unknown>) => {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch('/api/admin-datasources', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const d = (await r.json()) as { ok?: boolean; message?: string }
      setMsg(d.ok ? t('ve.lit.sm_saved') : d.message ?? t('ve.lit.sm_could_not_save'))
      if (d.ok) await load()
    } finally {
      setBusy(false)
    }
  }

  const edit = (l: Datasource) => { setSlug(l.slug); setLabel(l.label); setText(itemsToText(l.items)) }

  return (
    <div className="ve-shared-lists">
      <p className="ve-panel__hint">{t('ve.lit.sm_lists_reuse_help')}</p>
      {lists.map((l) => (
        <p key={l.slug} className="ve-panel__hint">
          <strong>{l.slug}</strong> {t('ve.lit.sm_choices_count', { n: l.items.length })}{' '}
          <button type="button" className="ve-btn ve-btn--ghost" onClick={() => edit(l)}>{t('common.edit')}</button>{' '}
          <button type="button" className="ve-btn ve-btn--ghost" disabled={busy} onClick={() => post({ action: 'delete', slug: l.slug })}>{t('common.delete')}</button>
        </p>
      ))}
      <input type="text" aria-label={t('ve.lit.sm_list_name')} placeholder={t('ve.lit.sm_list_name_placeholder')} value={slug} onChange={(e) => setSlug(e.target.value)} />
      <input type="text" aria-label={t('ve.lit.sm_list_title')} placeholder={t('ve.lit.sm_title_optional')} value={label} onChange={(e) => setLabel(e.target.value)} />
      <textarea aria-label={t('ve.lit.sm_choices')} rows={5} placeholder={t('ve.x.sharedListsCard.choicesPlaceholder')} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="ve-btn ve-btn--ghost" disabled={busy || !slug.trim()} onClick={() => post({ action: 'save', slug, label, text })}>{t('ve.lit.sm_save_list')}</button>
      {msg ? <p role="status" className="ve-panel__hint">{msg}</p> : null}
    </div>
  )
}
