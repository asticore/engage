'use client'

import React, { useEffect, useState } from 'react'

type Option = { id: string; name: string }
type View = { pick: string; options: Option[]; check: { light: boolean; dark: boolean } }

/** What the owner sees in words: which themes use the pick and which fall back to the built-in colour. */
export function describeAdminAccent(view: View): string {
  if (!view.pick) return 'Default: light uses the built-in navy and dark uses the built-in cyan.'
  const name = view.options.find((o) => o.id === view.pick)?.name ?? 'The picked colour'
  if (view.check.light && view.check.dark) return `Light and dark use ${name}.`
  if (view.check.light) return `Light uses ${name}. Dark falls back to the built-in cyan: ${name} fails the contrast check on the dark background.`
  if (view.check.dark) return `Dark uses ${name}. Light falls back to the built-in navy: ${name} fails the contrast check on the light background.`
  return `${name} fails the contrast check in light and dark, so both fall back to the built-in colours (navy and cyan).`
}

export function AdminAccentClient() {
  const [view, setView] = useState<View | null>(null)
  const [choice, setChoice] = useState('')
  const [status, setStatus] = useState<'loading' | 'idle' | 'saving' | 'saved' | 'error'>('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    fetch('/api/admin-accent')
      .then((r): Promise<View & { error?: string }> => r.json())
      .then((d) => {
        if (!live) return
        if (d.error) throw new Error(d.error)
        setView(d)
        setChoice(d.pick)
        setStatus('idle')
      })
      .catch(() => {
        if (live) {
          setError('Could not load the admin colour.')
          setStatus('error')
        }
      })
    return () => {
      live = false
    }
  }, [])

  const save = async () => {
    setStatus('saving')
    setError('')
    try {
      const res = await fetch('/api/admin-accent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: choice }) })
      const data = (await res.json().catch((): null => null)) as (View & { error?: string }) | null
      if (!res.ok || !data || data.error) throw new Error(data?.error ?? 'Could not save.')
      setView(data)
      setStatus('saved')
      // Reload so the admin draws in the new colour; the words above come back from the saved view after the reload.
      setTimeout(() => window.location.reload(), 1500)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
      setStatus('error')
    }
  }

  return (
    <div style={{ maxWidth: 760, padding: '1rem' }}>
      <h2>Admin colour</h2>
      <p>
        The admin uses this colour for buttons, links and focus. Pick one of your brand colours. It is used only where it passes a contrast check on the light and dark
        backgrounds; otherwise that theme keeps the built-in navy (light) or cyan (dark).
      </p>
      <label htmlFor="admin-accent-pick">Admin colour</label>{' '}
      <select id="admin-accent-pick" value={choice} onChange={(e) => { setChoice(e.target.value); setStatus('idle') }} disabled={!view || status === 'saving'}>
        <option value="">Default (navy)</option>
        {view?.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>{' '}
      <button type="button" onClick={save} disabled={!view || status === 'saving' || choice === view?.pick}>
        {status === 'saving' ? 'Saving...' : 'Save'}
      </button>
      <p role="status">
        {status === 'saved' && view ? `${describeAdminAccent(view)} Reloading...` : error || (view && status !== 'loading' ? describeAdminAccent(view) : '')}
      </p>
    </div>
  )
}
