'use client'

import { useCallback, useEffect, useState } from 'react'

import { memberTemplateCsv, summarizePlan, toCsv } from './bulk'
import { appConfirm } from '@/admin/components/AppDialog'

type Tier = { id: number; slug: string; name: string }
type Row = { id: number; email: string; name: string; tierId: number; tier: string; status: string; startedAt: string | null; renewsAt: string | null }
type PlanRow = { line: number; email: string; action: 'create' | 'update' | 'skip'; message: string }
type Result = { line?: number; id?: number; email?: string; ok: boolean; message?: string; error?: string }

const STATUSES = ['pending', 'trialing', 'active', 'past-due', 'cancelled', 'expired']
const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : '')
const COLUMNS: Array<[string, string]> = [['email', 'Email'], ['name', 'Name'], ['tier', 'Tier'], ['status', 'Status'], ['startedAt', 'Started'], ['renewsAt', 'Renews']]

const CHUNK = 200
const download = (name: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** Memberships with filter, sort and bulk tier or status change, plus a CSV import with a plan shown first. */
export function MemberBulkPanel() {
  const [tiers, setTiers] = useState<Tier[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [tierFilter, setTierFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sort, setSort] = useState('email')
  const [dir, setDir] = useState<'asc' | 'desc'>('asc')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [setTierTo, setSetTierTo] = useState('')
  const [setStatusTo, setSetStatusTo] = useState('')
  const [message, setMessage] = useState('')
  const [csv, setCsv] = useState('email,tier,status,started,renews\n')
  const [defaultTier, setDefaultTier] = useState('')
  const [plan, setPlan] = useState<PlanRow[] | null>(null)
  const [results, setResults] = useState<Result[] | null>(null)
  const [errorsOnly, setErrorsOnly] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    const params = new URLSearchParams({ q, sort, dir })
    if (tierFilter) params.set('tier', tierFilter)
    if (statusFilter) params.set('status', statusFilter)
    const res = await fetch(`/api/admin-member-bulk?${params}`)
    const body = (await res.json().catch(() => ({}))) as { tiers?: Tier[]; rows?: Row[]; total?: number; error?: string }
    if (!res.ok) return setMessage(body.error ?? 'Could not load memberships.')
    setTiers(body.tiers ?? [])
    setRows(body.rows ?? [])
    setTotal(body.total ?? 0)
    setPicked(new Set())
  }, [q, tierFilter, statusFilter, sort, dir])
  useEffect(() => {
    void load()
  }, [load])

  const post = async (payload: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    setMessage('')
    const res = await fetch('/api/admin-member-bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      setMessage(String(body.error ?? 'That did not work.'))
      return null
    }
    return body
  }

  const bulk = async (action: 'setTier' | 'setStatus'): Promise<void> => {
    const ids = [...picked]
    const what = action === 'setTier' ? `tier "${tiers.find((t) => String(t.id) === setTierTo)?.name ?? ''}"` : `status "${setStatusTo}"`
    if (!(await appConfirm(`Set ${what} on ${ids.length} membership${ids.length === 1 ? '' : 's'}?`, { danger: true }))) return
    let done = 0
    const failed: string[] = []
    for (let i = 0; i < ids.length; i += CHUNK) {
      const body = await post({ action, ids: ids.slice(i, i + CHUNK), tier: Number(setTierTo), status: setStatusTo })
      if (!body) return
      done += Number(body.done)
      for (const r of (body.results as Array<{ id: number; ok: boolean; error?: string }>) ?? []) if (!r.ok) failed.push(`${rows.find((x) => x.id === r.id)?.email ?? r.id}: ${r.error ?? 'failed'}`)
    }
    setMessage(`Updated ${done} of ${ids.length}.${failed.length ? ` Skipped ${failed.length}: ${failed.slice(0, 3).join('; ')}${failed.length > 3 ? '…' : ''}` : ''}`)
    await load()
  }

  const importCsv = async (dryRun: boolean): Promise<void> => {
    const body = await post({ action: 'import', csv, dryRun, defaultTier: defaultTier || undefined })
    if (!body) return
    if (dryRun) {
      setPlan(body.plan as PlanRow[])
      setResults(null)
    } else {
      setResults(body.results as Result[])
      setPlan(null)
      setMessage(`Imported ${String(body.done)} rows.`)
      await load()
    }
  }

  const toggleSort = (key: string): void => {
    if (key === sort) setDir(dir === 'asc' ? 'desc' : 'asc')
    else {
      setSort(key)
      setDir('asc')
    }
  }
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(r.id))

  return (
    <div className="stack">
      {message ? <p role="status" className="badge">{message}</p> : null}

      <section className="stack">
        <h2>Memberships ({rows.length} of {total})</h2>
        <div className="cluster">
          <input type="search" placeholder="Search email or name" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Filter by tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="">All tiers</option>
            {tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="cluster">
          <strong>{picked.size} selected</strong>
          {rows.length > 0 && picked.size < rows.length ? <button type="button" className="btn btn--ghost" onClick={() => setPicked(new Set(rows.map((r) => r.id)))}>Select all {rows.length} matching</button> : null}
          {picked.size > 0 ? <button type="button" className="btn btn--ghost" onClick={() => setPicked(new Set())}>Clear</button> : null}
          <select aria-label="Tier to set" value={setTierTo} onChange={(e) => setSetTierTo(e.target.value)}>
            <option value="">Move to tier…</option>
            {tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button type="button" className="btn" disabled={picked.size === 0 || !setTierTo} onClick={() => void bulk('setTier')}>Set tier</button>
          <select aria-label="Status to set" value={setStatusTo} onChange={(e) => setSetStatusTo(e.target.value)}>
            <option value="">Set status…</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" className="btn" disabled={picked.size === 0 || !setStatusTo} onClick={() => void bulk('setStatus')}>Set status</button>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th><input type="checkbox" aria-label="Select all shown" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(rows.map((r) => r.id)))} /></th>
              {COLUMNS.map(([key, label]) => (
                <th key={key} aria-sort={sort === key ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className="btn btn--ghost" onClick={() => toggleSort(key)}>{label}{sort === key ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><input type="checkbox" aria-label={`Select ${r.email}`} checked={picked.has(r.id)} onChange={() => { const next = new Set(picked); if (next.has(r.id)) next.delete(r.id); else next.add(r.id); setPicked(next) }} /></td>
                <td>{r.email}</td><td>{r.name}</td><td>{r.tier}</td><td>{r.status}</td><td>{day(r.startedAt)}</td><td>{day(r.renewsAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="text-muted">No memberships match.</p> : null}
      </section>

      <section className="stack">
        <h2>Bulk upload</h2>
        <p className="text-muted">Paste a CSV or choose a file. Columns: email (required), tier (slug or name), status (default active), started, renews (dates like 2026-12-31). People must already have an account. Up to 500 rows. You see the plan before anything is saved.</p>
        <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()) }} />
        <textarea rows={8} aria-label="CSV" value={csv} onChange={(e) => setCsv(e.target.value)} />
        <div className="cluster">
          <select aria-label="Tier for rows with no tier" value={defaultTier} onChange={(e) => setDefaultTier(e.target.value)}>
            <option value="">Tier for blank rows: none</option>
            {tiers.map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
          </select>
          <button type="button" className="btn btn--ghost" onClick={() => download('members-template.csv', memberTemplateCsv(tiers))}>Download template</button>
          <button type="button" className="btn" onClick={() => void importCsv(true)}>Show plan</button>
          <button type="button" className="btn btn--primary" disabled={!plan || plan.every((p) => p.action === 'skip')} onClick={() => void importCsv(false)}>Import {plan ? plan.filter((p) => p.action !== 'skip').length : 0} rows</button>
        </div>
        {plan ? (() => { const sum = summarizePlan(plan); return <p role="status">{sum.create} to add, {sum.update} to update, {sum.skip} skipped. <label><input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} /> Show only skipped</label></p> })() : null}
        {plan ? (
          <table className="table">
            <thead><tr><th>Line</th><th>Email</th><th>Action</th><th>Note</th></tr></thead>
            <tbody>{plan.filter((p) => !errorsOnly || p.action === 'skip').map((p) => <tr key={p.line}><td>{p.line}</td><td>{p.email}</td><td>{p.action}</td><td>{p.message}</td></tr>)}</tbody>
          </table>
        ) : null}
        {results ? <button type="button" className="btn btn--ghost" onClick={() => download('members-import-results.csv', toCsv([['line', 'email', 'result', 'note'], ...results.map((r) => [r.line, r.email, r.ok ? 'saved' : 'skipped', r.message ?? ''])]))}>Download results CSV</button> : null}
        {results ? (
          <table className="table">
            <thead><tr><th>Line</th><th>Email</th><th>Result</th></tr></thead>
            <tbody>{results.map((r) => <tr key={r.line}><td>{r.line}</td><td>{r.email}</td><td>{r.ok ? 'Saved' : 'Skipped'}: {r.message}</td></tr>)}</tbody>
          </table>
        ) : null}
      </section>
    </div>
  )
}
