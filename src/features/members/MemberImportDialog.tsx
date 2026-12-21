'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

import { memberTemplateCsv, summarizePlan, toCsv } from './bulk'

type Tier = { id: number; slug: string; name: string }
type PlanRow = { line: number; email: string; action: 'create' | 'update' | 'skip'; message: string }
type Result = { line?: number; email?: string; ok: boolean; message?: string }

const download = (name: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** The "Add members in bulk" button on the Users page and the popup it opens: paste or choose a CSV, see the plan, then import. */
export function MemberImportDialog() {
  const router = useRouter()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [tiers, setTiers] = useState<Tier[]>([])
  const [csv, setCsv] = useState('email,tier,status,started,renews\n')
  const [defaultTier, setDefaultTier] = useState('')
  const [plan, setPlan] = useState<PlanRow[] | null>(null)
  const [results, setResults] = useState<Result[] | null>(null)
  const [errorsOnly, setErrorsOnly] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const open = async (): Promise<void> => {
    dialogRef.current?.showModal()
    const res = await fetch('/api/admin-member-bulk?tiersOnly=1')
    const body = (await res.json().catch(() => ({}))) as { tiers?: Tier[] }
    setTiers(body.tiers ?? [])
  }

  const close = (): void => {
    dialogRef.current?.close()
    if (results) router.refresh()
  }

  const importCsv = async (dryRun: boolean): Promise<void> => {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/admin-member-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import', csv, dryRun, defaultTier: defaultTier || undefined }),
      })
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (!res.ok) return setMessage(String(body.error ?? 'That did not work.'))
      if (dryRun) {
        setPlan(body.plan as PlanRow[])
        setResults(null)
      } else {
        setResults(body.results as Result[])
        setPlan(null)
        setMessage(`Imported ${String(body.done)} rows.`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button className="btn" onClick={() => void open()} type="button">
        Add members in bulk
      </button>
      <dialog aria-labelledby="member-import-title" className="app-dialog" onClose={() => { if (results) router.refresh() }} ref={dialogRef} style={{ maxWidth: 'min(900px, 94vw)', width: '100%' }}>
        <div className="stack">
          <h2 id="member-import-title">Add members in bulk</h2>
          <p className="text-muted">
            Paste a CSV or choose a file. Columns: email (required), tier (slug or name), status (default active), started, renews (dates like 2026-12-31). People must already have an account. Up to 500 rows. You see the plan before anything is saved.
          </p>
          {message ? <p className="badge" role="status">{message}</p> : null}
          <input accept=".csv,text/csv" aria-label="CSV file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()) }} type="file" />
          <textarea aria-label="CSV" onChange={(e) => { setCsv(e.target.value); setPlan(null) }} rows={8} value={csv} />
          <div className="cluster">
            <select aria-label="Tier for rows with no tier" onChange={(e) => setDefaultTier(e.target.value)} value={defaultTier}>
              <option value="">Tier for blank rows: none</option>
              {tiers.map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
            </select>
            <button className="btn btn--ghost" onClick={() => download('members-template.csv', memberTemplateCsv(tiers))} type="button">Download template</button>
            <button className="btn" disabled={busy} onClick={() => void importCsv(true)} type="button">Show plan</button>
            <button className="btn btn--primary" disabled={busy || !plan || plan.every((p) => p.action === 'skip')} onClick={() => void importCsv(false)} type="button">
              Import {plan ? plan.filter((p) => p.action !== 'skip').length : 0} rows
            </button>
            <button className="btn btn--ghost" onClick={close} type="button">Close</button>
          </div>
          {plan ? (() => {
            const sum = summarizePlan(plan)
            return (
              <p role="status">
                {sum.create} to add, {sum.update} to update, {sum.skip} skipped.{' '}
                <label><input checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} type="checkbox" /> Show only skipped</label>
              </p>
            )
          })() : null}
          {plan ? (
            <table className="table">
              <thead><tr><th>Line</th><th>Email</th><th>Action</th><th>Note</th></tr></thead>
              <tbody>{plan.filter((p) => !errorsOnly || p.action === 'skip').map((p) => <tr key={p.line}><td>{p.line}</td><td>{p.email}</td><td>{p.action}</td><td>{p.message}</td></tr>)}</tbody>
            </table>
          ) : null}
          {results ? (
            <>
              <button className="btn btn--ghost" onClick={() => download('members-import-results.csv', toCsv([['line', 'email', 'result', 'note'], ...results.map((r) => [r.line, r.email, r.ok ? 'saved' : 'skipped', r.message ?? ''])]))} type="button">Download results CSV</button>
              <table className="table">
                <thead><tr><th>Line</th><th>Email</th><th>Result</th></tr></thead>
                <tbody>{results.map((r) => <tr key={r.line}><td>{r.line}</td><td>{r.email}</td><td>{r.ok ? 'Saved' : 'Skipped'}: {r.message}</td></tr>)}</tbody>
              </table>
            </>
          ) : null}
        </div>
      </dialog>
    </>
  )
}
