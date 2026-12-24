'use client'

import React, { useEffect, useState } from 'react'

import type { RewardsSettings } from '@/features/rewards/settings'

type Role = { slug: string; name: string }

export function RewardsSettingsClient() {
  const [settings, setSettings] = useState<RewardsSettings | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let live = true
    fetch('/api/admin-rewards-settings')
      .then(async (r) => {
        if (!r.ok) throw new Error()
        const data = (await r.json()) as { settings: RewardsSettings; roles: Role[] }
        if (!live) return
        setSettings(data.settings)
        setRoles(data.roles)
      })
      .catch(() => {
        if (live) setMessage('Could not load this setting. Reload the page.')
      })
    return () => {
      live = false
    }
  }, [])

  const change = (patch: Partial<RewardsSettings>) => {
    if (settings) setSettings({ ...settings, ...patch })
    setMessage('')
  }

  const save = async () => {
    setSaving(true)
    setMessage('')
    try {
      const res = await fetch('/api/admin-rewards-settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) })
      const data = (await res.json().catch((): null => null)) as { error?: string } | null
      if (!res.ok) throw new Error(data?.error ?? 'Could not save.')
      setMessage('Saved.')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ maxWidth: 760, padding: '1rem' }}>
      <h2>Points and streaks</h2>
      <p>Points, streaks and badges in the admin for real work, such as publishing a page. Customers never see them. Switching this off keeps what people have earned.</p>
      {settings ? (
        <>
          <p>
            <label>
              <input type="checkbox" checked={settings.on} onChange={(e) => change({ on: e.target.checked })} disabled={saving} /> On for this site
            </label>
          </p>
          <fieldset disabled={saving || !settings.on}>
            <legend>Roles that take part</legend>
            {roles.map((role) => (
              <div key={role.slug}>
                <label>
                  <input
                    type="checkbox"
                    checked={settings.roles.includes(role.slug)}
                    onChange={(e) => change({ roles: e.target.checked ? [...settings.roles, role.slug] : settings.roles.filter((slug) => slug !== role.slug) })}
                  />{' '}
                  {role.name}
                </label>
              </div>
            ))}
          </fieldset>
          <p>
            <label>
              <input type="checkbox" checked={settings.board} onChange={(e) => change({ board: e.target.checked })} disabled={saving || !settings.on} /> Show a weekly team board on Home
            </label>
          </p>
          <p>Lists who published or improved the most since Monday, with names, to everyone who takes part. People who switch off points in My preferences are not listed. Nothing shows until two people take part.</p>
        </>
      ) : null}
      <p>
        <button type="button" onClick={save} disabled={!settings || saving}>
          {saving ? 'Saving...' : 'Save'}
        </button>{' '}
        <span role="status">{message}</span>
      </p>
    </div>
  )
}
