'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'

import './automations.css'

const CONTENT = [['posts', 'Blog posts'], ['pages', 'Pages'], ['events', 'Events'], ['courses', 'Courses'], ['products', 'Products']] as const

/** Sets up the first approval in one go: what needs a check, and who checks it. Turns content approval on with a one-step flow. */
export function QuickApproval({ people }: { people: Array<{ id: number; name: string }> }) {
  const router = useRouter()
  const [collection, setCollection] = useState('posts')
  const [approverId, setApproverId] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  const save = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin-automations', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'quick-approval', collection, approverId: Number(approverId) }) })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return setMessage({ text: body.error ?? 'That did not work. Try again.', error: true })
      setMessage({ text: 'Approval is on. Open a draft and press Request approval to try it.', error: false })
      router.refresh()
    } catch {
      setMessage({ text: 'Could not reach the site. Check your connection and try again.', error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="au-node au-quick" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <h3 className="au-node__title">Set up your first approval</h3>
      <p className="text-muted">Editors press Request approval on a draft. The approver gets a task, and approving it puts the draft live. Admins can still publish directly.</p>
      <div className="au-row">
        <label className="au-field">
          <span>What needs approval</span>
          <select className="select" value={collection} onChange={(e) => setCollection(e.target.value)}>
            {CONTENT.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="au-field">
          <span>Who approves it</span>
          <select className="select" required value={approverId} onChange={(e) => setApproverId(e.target.value)}>
            <option value="">Choose a person</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>
      {message ? <p className={message.error ? 'au-notice au-notice--error' : 'au-notice'} role={message.error ? 'alert' : 'status'}>{message.text}</p> : null}
      <div className="au-bar"><button type="submit" className="btn btn--primary" disabled={busy || approverId === ''}>{busy ? 'Turning on...' : 'Turn on approval'}</button></div>
    </form>
  )
}
