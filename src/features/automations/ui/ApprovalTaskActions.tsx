'use client'

import React, { useState } from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'

import './automations.css'

type Props = { task: { id: number; title: string; href?: string | null; meta?: Record<string, unknown> | null }; onDone: () => void }

/**
 * The buttons of an approval on a task list: open it, approve it (which puts it live), or send it back with a note.
 * The review route decides who may do this and closes the task, so nothing is ticked off from here.
 */
export function ApprovalTaskActions({ task, onDone }: Props) {
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const act = async (payload: Record<string, unknown>) => {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/admin-review', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: task.meta?.collection, id: task.meta?.docId, ...payload }) })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (res.ok) return onDone()
      setMessage(res.status === 404 ? 'This content was deleted, so there is nothing to approve.' : (body.error ?? 'That did not work. Try again.'))
      // The task was out of date and has been put right: show the list as it is now.
      if (res.status === 404 || res.status === 409) onDone()
    } catch {
      setMessage('Could not reach the site. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="au-approve">
      <div className="au-approve__buttons">
        {task.href ? <AdminLink path={task.href} className="btn">Open</AdminLink> : null}
        <button type="button" className="btn btn--primary" disabled={busy} aria-label={`Approve and publish: ${task.title}`} onClick={() => void act({ action: 'approve', alsoPublish: true })}>{busy && !asking ? 'Approving...' : 'Approve and publish'}</button>
        <button type="button" className="btn" disabled={busy} aria-expanded={asking} onClick={() => setAsking((v) => !v)}>Request changes</button>
      </div>
      {asking && (
        <div className="au-approve__note">
          <textarea className="textarea" rows={2} aria-label="What needs to change" placeholder="What needs to change?" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className="btn" disabled={busy || note.trim() === ''} onClick={() => void act({ action: 'request_changes', note: note.trim() })}>Send back</button>
        </div>
      )}
      {message ? <p className="au-notice au-notice--error" role="alert">{message}</p> : null}
    </div>
  )
}
