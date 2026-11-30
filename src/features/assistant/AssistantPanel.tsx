'use client'

import React, { useEffect, useRef, useState } from 'react'

import { ASSISTANT_SUGGESTIONS } from './core'

type Turn = { role: 'user' | 'assistant'; content: string }
type Done = { verb: string; collection: 'pages' | 'posts'; id: number | string; title: string }
type Api = { available?: boolean; denied?: string[]; isAdmin?: boolean; ok?: boolean; error?: string; message?: string; refused?: string; action?: Done; guide?: { text: string; edited: boolean } }
type Shown = Turn & { refused?: string; done?: Done }

const adminLink = (d: Done): string => `/admin/collections/${d.collection}/${d.id}`

/** Home page assistant: start suggestions, a chat, and (for administrators) the editable site guide. Hidden when unavailable. */
export const AssistantPanel: React.FC = () => {
  const [state, setState] = useState<{ available: boolean; denied: string[]; isAdmin: boolean } | null>(null)
  const [turns, setTurns] = useState<Shown[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [guide, setGuide] = useState<{ text: string; edited: boolean } | null>(null)
  const [guideNote, setGuideNote] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let live = true
    fetch('/api/assistant', { credentials: 'same-origin' })
      .then((r) => r.json() as Promise<Api>)
      .then((d) => live && setState({ available: Boolean(d.available), denied: d.denied ?? [], isAdmin: Boolean(d.isAdmin) }))
      .catch(() => live && setState({ available: false, denied: [], isAdmin: false }))
    return () => {
      live = false
    }
  }, [])

  if (!state?.available) return null

  const send = async () => {
    const text = input.trim()
    if (!text || busy) return
    const next: Shown[] = [...turns, { role: 'user', content: text }]
    setTurns(next)
    setInput('')
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
      })
      const d = (await res.json()) as Api
      if (!res.ok || !d.ok) setError(d.error ?? 'The assistant could not answer.')
      else setTurns([...next, { role: 'assistant', content: d.message ?? '', refused: d.refused, done: d.action }])
    } catch {
      setError('The assistant could not be reached.')
    } finally {
      setBusy(false)
    }
  }

  const openGuide = async () => {
    const d = await fetch('/api/assistant?guide=1', { credentials: 'same-origin' }).then((r) => r.json() as Promise<Api>).catch((): null => null)
    if (d?.guide) setGuide(d.guide)
  }
  const saveGuide = async (text: string) => {
    const res = await fetch('/api/assistant', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guide: text }) })
    setGuideNote(res.ok ? 'Saved.' : 'Could not save.')
    if (res.ok && !text.trim()) openGuide()
  }

  return (
    <section className="account-section" aria-label="Assistant">
      <h2>Assistant</h2>
      <p className="account-note">Ask for help or tell it what to do. It only saves drafts; you publish.</p>
      {state.denied.length > 0 && <p className="account-note">Your role cannot: {state.denied.join(', ')}.</p>}
      {turns.length === 0 && (
        <div className="account-link-row" role="group" aria-label="Suggestions">
          {ASSISTANT_SUGGESTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="button"
              onClick={() => {
                setInput(s.prompt)
                inputRef.current?.focus()
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite">
        {turns.map((t, i) => (
          <p key={i}>
            <strong>{t.role === 'user' ? 'You' : 'Assistant'}:</strong> {t.content}
            {t.done && (
              <>
                {' '}
                <a href={adminLink(t.done)}>Draft {t.done.verb}: {t.done.title}</a>
              </>
            )}
            {t.refused && <em> Not done: {t.refused}</em>}
          </p>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} rows={3} aria-label="Message to the assistant" style={{ width: '100%' }} />
      <button type="button" className="button" onClick={send} disabled={busy || !input.trim()}>
        {busy ? 'Thinking...' : 'Send'}
      </button>
      {state.isAdmin && (
        <details onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && !guide && openGuide()}>
          <summary>Site guide</summary>
          <p className="account-note">The assistant reads this to know your site. Edit it, or clear it to use the generated one.</p>
          {guide && (
            <>
              <textarea value={guide.text} onChange={(e) => setGuide({ ...guide, text: e.target.value })} rows={12} style={{ width: '100%' }} aria-label="Site guide" />
              <button type="button" className="button" onClick={() => saveGuide(guide.text)}>Save guide</button>{' '}
              <button type="button" className="button" onClick={() => saveGuide('')}>Use generated guide</button> {guideNote}
            </>
          )}
        </details>
      )}
    </section>
  )
}
