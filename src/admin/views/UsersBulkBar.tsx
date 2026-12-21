'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

type Action = 'ban' | 'unban' | 'revokeSessions' | 'setRole' | 'setTier' | 'setStatus'
type Result = { id: number; email?: string; ok: boolean; error?: string }
export type BulkTier = { id: number; name: string }

const LABELS: Record<Action, string> = {
  ban: 'Ban',
  unban: 'Unban',
  revokeSessions: 'Sign out everywhere',
  setRole: 'Change role',
  setTier: 'Set membership tier',
  setStatus: 'Set membership status',
}
const MEMBER_ACTIONS: Action[] = ['setTier', 'setStatus']
const STATUSES = ['pending', 'trialing', 'active', 'past-due', 'cancelled', 'expired']

/** Bulk actions for staff and member users (Task 19f). Uses the same `data-bulk-row` checkboxes as the other lists. */
export function UsersBulkBar({ tiers }: { tiers?: BulkTier[] }) {
  const actions = (Object.keys(LABELS) as Action[]).filter((a) => !MEMBER_ACTIONS.includes(a) || tiers !== undefined)
  const router = useRouter()
  const [ids, setIds] = useState<number[]>([])
  const [action, setAction] = useState<Action | ''>('')
  const [reason, setReason] = useState('')
  const [days, setDays] = useState('')
  const [role, setRole] = useState('viewer')
  const [tier, setTier] = useState('')
  const [status, setStatus] = useState('active')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [failures, setFailures] = useState<Result[]>([])

  useEffect(() => {
    const sync = (event: Event) => {
      const target = event.target as HTMLInputElement | null
      if (!target || target.tagName !== 'INPUT') return
      if (target.hasAttribute('data-bulk-all')) {
        for (const box of document.querySelectorAll<HTMLInputElement>('input[data-bulk-row]')) box.checked = target.checked
      } else if (!target.hasAttribute('data-bulk-row')) return
      setIds(Array.from(document.querySelectorAll<HTMLInputElement>('input[data-bulk-row]:checked')).map((b) => Number(b.value)))
      setConfirming(false)
    }
    document.addEventListener('change', sync)
    return () => document.removeEventListener('change', sync)
  }, [])

  const run = async () => {
    setBusy(true)
    setMessage(null)
    setFailures([])
    try {
      const membership = action === 'setTier' || action === 'setStatus'
      const res = await fetch(membership ? '/api/admin-member-bulk' : '/api/admin-user-bulk', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(membership ? { action: action === 'setTier' ? 'setTierForUsers' : 'setStatusForUsers', userIds: ids, tier: Number(tier), status } : { action, ids, reason, days, role }),
      })
      const data = (await res.json().catch((): null => null)) as { error?: string; done?: number; results?: Result[] } | null
      if (!res.ok || !data) {
        setMessage(data?.error ?? 'Something went wrong.')
      } else {
        setMessage(`${data.done ?? 0} of ${ids.length} users changed.`)
        setFailures((data.results ?? []).filter((r) => !r.ok))
        setConfirming(false)
        router.refresh()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="es-bulk" role="region" aria-label="Bulk actions for users">
      <span>{ids.length} selected</span>
      <select aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value as Action | ''); setConfirming(false) }}>
        <option value="">Choose an action…</option>
        {actions.map((a) => <option key={a} value={a}>{LABELS[a]}</option>)}
      </select>
      {action === 'ban' && (
        <>
          <input aria-label="Reason" maxLength={300} placeholder="Reason (private)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <input aria-label="Days" inputMode="numeric" placeholder="Days (empty = permanent)" value={days} onChange={(e) => setDays(e.target.value)} />
        </>
      )}
      {action === 'setRole' && (
        <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
      )}
      {action === 'setTier' && (
        <select aria-label="Tier" value={tier} onChange={(e) => { setTier(e.target.value); setConfirming(false) }}>
          <option value="">Choose a tier…</option>
          {(tiers ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      )}
      {action === 'setStatus' && (
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      )}
      {!confirming ? (
        <button className="btn" disabled={ids.length === 0 || action === '' || (action === 'setTier' && tier === '')} onClick={() => setConfirming(true)} type="button">Apply</button>
      ) : (
        <>
          <span>{`${LABELS[action as Action]} ${ids.length} user${ids.length === 1 ? '' : 's'}?`}</span>
          <button className="btn" disabled={busy} onClick={run} type="button">Confirm</button>
          <button className="btn" disabled={busy} onClick={() => setConfirming(false)} type="button">Cancel</button>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {failures.length > 0 && <ul>{failures.map((f) => <li key={f.id}>{f.email ?? `User #${f.id}`}: {f.error}</li>)}</ul>}
    </div>
  )
}
