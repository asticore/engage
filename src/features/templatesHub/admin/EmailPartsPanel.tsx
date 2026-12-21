'use client'

import React, { useState } from 'react'

import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import '@/admin/views/email-designer.css'
import { PART_LABELS, blankPart, type EmailPart, type PartKind } from '@/features/emailAutomations/parts'

/**
 * Templates hub, "Email headers and footers" tab: the saved headers and footers that the email builder can insert
 * at the top or end of any automated email. Make one here, rename or delete it; edit its blocks in the builder.
 */
export function EmailPartsPanel({ initial }: { initial: EmailPart[] }) {
  const adminHref = useAdminHref()
  const [parts, setParts] = useState(initial)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<PartKind>('header')
  const [busy, setBusy] = useState(false)
  const [armed, setArmed] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const post = async (body: Record<string, unknown>): Promise<EmailPart[] | null> => {
    setBusy(true)
    try {
      const response = await fetch('/api/admin-email-parts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' })
      const data = (await response.json().catch((): null => null)) as { error?: string; list?: EmailPart[] } | null
      if (!response.ok || !data?.list) {
        setNotice({ tone: 'error', text: data?.error || 'It could not be saved. Try again.' })
        return null
      }
      setParts(data.list)
      return data.list
    } finally {
      setBusy(false)
    }
  }

  const create = async () => {
    if (!name.trim()) return setNotice({ tone: 'error', text: 'Give it a name.' })
    const item = { ...blankPart(kind), name: name.trim() }
    if (await post({ kind: 'save', item })) window.location.assign(`${adminHref('/email-builder')}?part=${encodeURIComponent(item.id)}`)
  }

  const rename = async (part: EmailPart, next: string) => {
    if (!next.trim() || next.trim() === part.name) return
    if (await post({ kind: 'save', item: { ...part, name: next.trim() } })) setNotice({ tone: 'ok', text: 'Renamed.' })
  }

  const remove = async (part: EmailPart) => {
    if (armed !== part.id) return setArmed(part.id)
    setArmed(null)
    if (await post({ kind: 'delete', id: part.id })) setNotice({ tone: 'ok', text: `"${part.name}" deleted. Emails that already use it keep their copy.` })
  }

  return (
    <div className="ed-page" style={{ display: 'grid', gap: 12, maxWidth: 820 }}>
      <p className="ed-muted">Headers, footers and sections you save here can be added to any automated email from the Parts tab of the email builder. A header goes at the top, a footer at the end, a section anywhere. Inserting copies the blocks, so changing a saved one later does not change emails that already use it.</p>
      {notice && <p className={`ed-notice ed-notice--${notice.tone}`} role="status">{notice.text}</p>}
      <div className="ed-actions" style={{ alignItems: 'end' }}>
        <label className="ed-field"><span className="ed-field__label">Name</span><input className="ed-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label className="ed-field"><span className="ed-field__label">Kind</span>
          <select className="ed-input" value={kind} onChange={(e) => setKind(e.target.value as PartKind)}><option value="header">Header</option><option value="footer">Footer</option><option value="section">Section</option></select>
        </label>
        <button type="button" className="ed-button ed-button--primary" disabled={busy} onClick={create}>Create and design</button>
      </div>
      {parts.length === 0 ? (
        <p className="ed-muted">None yet. Create one above, or save part of an email from the Parts tab in the email builder.</p>
      ) : (
        <table className="list-table">
          <thead><tr><th className="list-th">Name</th><th className="list-th">Kind</th><th className="list-th">Blocks</th><th className="list-th">Actions</th></tr></thead>
          <tbody>
            {parts.map((part) => (
              <tr key={part.id} className="list-row">
                <td className="list-td"><input className="ed-input" aria-label={`Name of ${part.name}`} defaultValue={part.name} maxLength={80} onBlur={(e) => { void rename(part, e.target.value) }} /></td>
                <td className="list-td">{PART_LABELS[part.kind]}</td>
                <td className="list-td">{part.blocks.length}</td>
                <td className="list-td" style={{ whiteSpace: 'nowrap' }}>
                  <a className="list-link" href={`${adminHref('/email-builder')}?part=${encodeURIComponent(part.id)}`}>Edit in builder</a>
                  {' · '}
                  <button type="button" className="ed-button ed-button--quiet" disabled={busy} onClick={() => { void remove(part) }} onBlur={() => setArmed((a) => (a === part.id ? null : a))}>{armed === part.id ? 'Click again to delete' : 'Delete'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
