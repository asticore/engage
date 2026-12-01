'use client'

import { useCallback, useEffect, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'

type Row = { ref: string; title: string; slug: string; ok: boolean; problems: string[] }
type Created = { created: { id: number; title: string; slug: string }[]; failed: { ref: string; title: string; message: string }[]; skipped: number }

const LABELS = { pages: 'bulkCreate.pages', posts: 'bulkCreate.posts', products: 'bulkCreate.products' } as const
type Batch = { id: string; at: string; by: string; items: { id: number }[]; undoneAt?: string }
type Collection = keyof typeof LABELS

/** Paste titles (one per line) or a CSV with title, slug, parent and template columns; check the plan; create the drafts; undo. */
export function BulkCreatePanel() {
  const t = useAdminT()
  const [collection, setCollection] = useState<Collection>('pages')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [done, setDone] = useState<Created | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [batches, setBatches] = useState<Batch[]>([])

  const call = async (action: 'preview' | 'create' | 'undo' | 'history', ids?: number[], batchId?: string): Promise<Record<string, unknown> | null> => {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/admin-bulk-create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, collection, text, ids, batchId }) })
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: string }
      if (!res.ok) {
        setMessage(body.error ?? t('bulkCreate.failed'))
        return null
      }
      return body
    } finally {
      setBusy(false)
    }
  }

  const loadHistory = useCallback(async (): Promise<void> => {
    try {
      const res = await fetch('/api/admin-bulk-create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'history', collection }) })
      const body = (await res.json().catch(() => ({}))) as { batches?: Batch[] }
      setBatches(res.ok ? (body.batches ?? []) : [])
    } catch {
      setBatches([])
    }
  }, [collection])
  useEffect(() => { void loadHistory() }, [loadHistory])

  const undoBatch = async (b: Batch): Promise<void> => {
    const body = await call('undo', undefined, b.id)
    if (body) {
      const kept = (body.kept as unknown[]).length
      setMessage(t('bulkCreate.removed', { count: String(body.removed) }) + (kept ? ' ' + t('bulkCreate.keptBatch', { count: String(kept) }) : ''))
      void loadHistory()
    }
  }

  const onFile = async (file: File | undefined): Promise<void> => {
    if (file) setText(await file.text())
    setRows(null)
  }

  const preview = async (): Promise<void> => {
    setDone(null)
    const body = await call('preview')
    if (body) setRows(body.rows as Row[])
  }
  const create = async (): Promise<void> => {
    const body = await call('create')
    if (body) {
      setDone(body as unknown as Created)
      setRows(null)
      void loadHistory()
    }
  }
  const undo = async (): Promise<void> => {
    if (!done) return
    const body = await call('undo', done.created.map((c) => c.id))
    if (body) {
      const kept = (body.kept as unknown[]).length
      setMessage(t('bulkCreate.removed', { count: String(body.removed) }) + (kept ? ' ' + t('bulkCreate.kept', { count: String(kept) }) : ''))
      setDone(null)
      void loadHistory()
    }
  }

  const creatable = rows?.filter((r) => r.ok).length ?? 0

  return (
    <div className="stack">
      <div className="cluster">
        <label className="field">{t('bulkCreate.create')}
          <select className="input" value={collection} onChange={(e) => { setCollection(e.target.value as Collection); setRows(null) }}>
            {(Object.keys(LABELS) as Collection[]).map((c) => <option key={c} value={c}>{t(LABELS[c])}</option>)}
          </select>
        </label>
        <label className="field">{t('bulkCreate.uploadCsv')}<input className="input" type="file" accept=".csv,text/csv,text/plain" onChange={(e) => void onFile(e.target.files?.[0])} /></label>
      </div>
      <label className="field">{t('bulkCreate.titlesHelp')}
        <textarea className="input" rows={10} value={text} onChange={(e) => { setText(e.target.value); setRows(null) }} />
      </label>
      <div className="cluster">
        <button type="button" className="btn" disabled={busy || !text.trim()} onClick={() => void preview()}>{busy ? t('bulkCreate.working') : t('bulkCreate.check')}</button>
        {rows ? <button type="button" className="btn" disabled={busy || creatable === 0} onClick={() => void create()}>{t('bulkCreate.createN', { count: String(creatable) })}</button> : null}
      </div>
      {message ? <p role="alert" className="badge">{message}</p> : null}
      {rows ? (
        <table className="table">
          <thead><tr><th>{t('bulkCreate.colRow')}</th><th>{t('bulkCreate.colTitle')}</th><th>{t('bulkCreate.colAddress')}</th><th>{t('bulkCreate.colResult')}</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.ref}><td>{r.ref}</td><td>{r.title}</td><td>{r.slug}</td><td>{r.ok ? t('bulkCreate.willCreate') : r.problems.join(' ')}</td></tr>)}
          </tbody>
        </table>
      ) : null}
      {done ? (
        <div className="card">
          <div className="card-body stack">
            <strong>{t('bulkCreate.summary', { created: String(done.created.length), skipped: String(done.skipped), failed: String(done.failed.length) })}</strong>
            {done.failed.map((f) => <p key={f.ref} className="text-muted">{f.ref} {f.title}: {f.message}</p>)}
            <p className="text-muted">{t('bulkCreate.undoHint')}</p>
            <button type="button" className="btn" disabled={busy || done.created.length === 0} onClick={() => void undo()}>{t('bulkCreate.undoBatch')}</button>
          </div>
        </div>
      ) : null}
      {batches.length ? (
        <div className="card">
          <div className="card-body stack">
            <strong>{t('bulkCreate.recent')}</strong>
            {batches.map((b) => (
              <div key={b.id} className="cluster">
                <span>{new Date(b.at).toLocaleString()} · {t('bulkCreate.batchLine', { count: String(b.items.length) })} · {b.by}</span>
                {b.undoneAt ? <span className="text-muted">{t('bulkCreate.undone')}</span> : <button type="button" className="btn" disabled={busy} onClick={() => void undoBatch(b)}>{t('bulkCreate.undo')}</button>}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
