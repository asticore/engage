'use client'

import { useEffect, useState } from 'react'

type Settings = { enabled: boolean; delayDays: number; onlySmall: boolean }
type Last = { version: string; at: string; status: 'updated' | 'needs-you' | 'failed'; message: string }
type Answer = { ok: boolean; available: boolean; settings: Settings; last: Last | null }

/** The automatic update switch and its two limits. Shown only on a lean install (the Deploy button's small repository). */
export function AutoUpdateSettings(): React.ReactElement | null {
  const [data, setData] = useState<Answer | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/admin-update-auto', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<Answer>) : null))
      .then((body) => setData(body))
      .catch((): void => undefined)
  }, [])

  if (!data || !data.available) return null

  const save = async (patch: Partial<Settings>): Promise<void> => {
    setSaving(true)
    try {
      const res = await fetch('/api/admin-update-auto', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })
      if (res.ok) setData((await res.json()) as Answer)
    } finally {
      setSaving(false)
    }
  }
  const { settings, last } = data

  return (
    <div className="stack" data-testid="auto-update">
      <strong>Update automatically</strong>
      <label className="cluster">
        <input type="checkbox" checked={settings.enabled} disabled={saving} onChange={(e) => void save({ enabled: e.target.checked })} />
        <span>Install new published releases for me. A backup is taken first and you get an email each time.</span>
      </label>
      {settings.enabled ? (
        <>
          <label className="cluster">
            <span>Wait</span>
            <input className="input" type="number" min={0} max={30} style={{ width: 80 }} value={settings.delayDays} disabled={saving} onChange={(e) => void save({ delayDays: Number(e.target.value) })} />
            <span>days after a release is published</span>
          </label>
          <label className="cluster">
            <input type="checkbox" checked={settings.onlySmall} disabled={saving} onChange={(e) => void save({ onlySmall: e.target.checked })} />
            <span>Only small updates (a new major version, such as 1.x to 2.0, waits for you)</span>
          </label>
        </>
      ) : null}
      <span className="text-muted">Releases that change existing data or database tables always wait for you. To go back, roll back to the previous version.</span>
      {last ? <span className="text-muted" data-testid="auto-update-last">Last automatic run: {last.message}</span> : null}
    </div>
  )
}
