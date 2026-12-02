'use client'

import React, { useCallback, useEffect, useState } from 'react'

import type { DomainRule } from './core'

/** Admin screen for sign-up by email domain. English only. */
export const DomainSignupPanel: React.FC = () => {
  const [rules, setRules] = useState<DomainRule[]>([])
  const [message, setMessage] = useState('')
  const [domain, setDomain] = useState('')
  const [role, setRole] = useState('customer')
  const [tier, setTier] = useState('')
  const [subdomains, setSubdomains] = useState(false)
  const [approval, setApproval] = useState(false)
  const [freeMail, setFreeMail] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin-domain-signup')
    const data = (await res.json().catch((): null => null)) as { rules?: DomainRule[]; error?: string } | null
    if (!res.ok) return setMessage(data?.error ?? 'Could not load the rules.')
    setRules(data?.rules ?? [])
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const post = async (body: Record<string, unknown>, ok: string): Promise<boolean> => {
    const res = await fetch('/api/admin-domain-signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = (await res.json().catch((): null => null)) as { error?: string; warning?: string | null } | null
    if (!res.ok) {
      setMessage(data?.error ?? 'That did not work.')
      return false
    }
    setMessage(data?.warning ? `${ok} ${data.warning}` : ok)
    await load()
    return true
  }

  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      {message && <p role="status">{message}</p>}
      <p>
        A person who signs up with an address on a listed domain and then confirms it from the emailed link gets the role set here, without an invite. Nothing is given before the address is confirmed. The admin role can never be given this way, and an account that already has a staff role is never changed. Make sure sign-up and email confirmation are switched on.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (await post({ action: 'save', domain, role, tierSlug: tier, allowSubdomains: subdomains, requireApproval: approval, allowFreeMail: freeMail }, 'Saved.')) {
            setDomain('')
            setTier('')
            setFreeMail(false)
          }
        }}
        style={{ display: 'grid', gap: '0.75rem', maxWidth: '36rem' }}
      >
        <label>Domain (for example company.com)<br /><input value={domain} onChange={(e) => setDomain(e.target.value)} required /></label>
        <label>Role<br />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="customer">Customer / member</option>
            <option value="viewer">Viewer (staff, read only)</option>
            <option value="editor">Editor (staff)</option>
          </select>
        </label>
        {role === 'customer' && (
          <label>Free membership tier slug (optional)<br /><input value={tier} onChange={(e) => setTier(e.target.value)} placeholder="basic" /></label>
        )}
        <label><input type="checkbox" checked={subdomains} onChange={(e) => setSubdomains(e.target.checked)} /> Also match subdomains such as mail.company.com</label>
        <label><input type="checkbox" checked={approval} onChange={(e) => setApproval(e.target.checked)} /> Hold for an admin: record the request in the audit log and do not give the role yet</label>
        <label><input type="checkbox" checked={freeMail} onChange={(e) => setFreeMail(e.target.checked)} /> I know this is a public mail domain such as gmail.com (anyone can have an address there)</label>
        <button type="submit">Save rule</button>
      </form>
      <h2>Rules</h2>
      {rules.length === 0 ? (
        <p>No domains listed. Sign-up works as it does today.</p>
      ) : (
        <table>
          <thead><tr><th>Domain</th><th>Role</th><th>Options</th><th /></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td>{r.domain}</td>
                <td>{r.role}{r.tierSlug ? ` (${r.tierSlug})` : ''}</td>
                <td>{[r.allowSubdomains ? 'subdomains' : '', r.requireApproval ? 'held for admin' : '', r.allowFreeMail ? 'public mail' : '', r.enabled ? '' : 'off'].filter(Boolean).join(', ') || 'none'}</td>
                <td>
                  <button type="button" onClick={() => void post({ action: 'toggle', id: r.id, enabled: !r.enabled }, r.enabled ? 'Switched off.' : 'Switched on.')}>{r.enabled ? 'Switch off' : 'Switch on'}</button>{' '}
                  <button type="button" onClick={() => void post({ action: 'delete', id: r.id }, 'Removed.')}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
