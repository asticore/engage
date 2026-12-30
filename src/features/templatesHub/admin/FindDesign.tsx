'use client'

import { AI_PROVIDER_NAMES, AI_PROVIDERS } from '@/features/ai/models'
import React, { useEffect, useState } from 'react'

import { templateButtonClass } from '@/features/siteTemplates/admin/NewTemplate'

type Taste = { notes: string[]; liked: Array<{ key: string; title: string; kind: string }>; sites: Array<{ host: string; note: string }> }
type Suggestion = { key: string; library: string; slug: string; title: string; theme: string; previewUrl: string; reason: string }
type Info = { taste: Taste; providers: Record<string, boolean>; kinds: string[] }

const KIND_LABELS: Record<string, string> = {
  header: 'Header',
  footer: 'Footer',
  'archive-shop': 'Shop archive',
  'archive-blog': 'Blog archive',
  'single-product': 'Single product',
  'single-post': 'Single post',
  'single-event': 'Single event',
  'not-found': '404 page',
  'search-results': 'Search results',
  loop: 'Loop card',
  popup: 'Popup',
}

async function call<T>(url: string, init?: RequestInit): Promise<T & { ok?: boolean; error?: string }> {
  const res = await fetch(url, { credentials: 'include', ...init })
  return (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string }
}

/**
 * Find a design (Task 14, Clone a site AI step). Say what to build and what you like, optionally point at a site you
 * like, and the assistant ranks the best matching ready-made examples from your template libraries. It never writes
 * markup: a pick becomes a switched-off draft in the visual builder, tied to your theme. What you say and like is
 * remembered (and can be cleared) so the next round fits your style better.
 */
export const FindDesign: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [info, setInfo] = useState<Info | null>(null)
  const [kind, setKind] = useState('header')
  const [notes, setNotes] = useState('')
  const [url, setUrl] = useState('')
  const [provider, setProvider] = useState('claude')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [results, setResults] = useState<Suggestion[]>([])
  const [liked, setLiked] = useState<string[]>([])

  useEffect(() => {
    void call<Info>('/api/admin-design-assist').then((json) => {
      if (json.ok === false || !json.taste) {
        setError(json.error || 'The assistant could not be loaded.')
        return
      }
      setInfo(json as Info)
      const keyed = Object.entries(json.providers ?? {}).find(([, on]) => on)
      if (keyed) setProvider(keyed[0])
    })
  }, [])

  const suggest = async () => {
    setBusy('suggest')
    setError('')
    setResults([])
    const json = await call<{ suggestions?: Suggestion[]; taste?: Taste }>('/api/admin-design-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'suggest', kind, notes, url, provider }),
    }).catch(() => ({ ok: false, error: 'The assistant could not be reached.' }) as { ok?: boolean; error?: string; suggestions?: Suggestion[]; taste?: Taste })
    if (json.ok === false || !json.suggestions) setError(json.error || 'No suggestion came back.')
    else {
      setResults(json.suggestions)
      if (json.taste) setInfo((cur) => (cur ? { ...cur, taste: json.taste as Taste } : cur))
    }
    setBusy('')
  }

  const like = async (item: Suggestion) => {
    const json = await call<{ taste?: Taste }>('/api/admin-design-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'like', key: item.key, title: item.title, kind }),
    })
    if (json.ok !== false && json.taste) {
      setLiked((cur) => [...cur, item.key])
      setInfo((cur) => (cur ? { ...cur, taste: json.taste as Taste } : cur))
    }
  }

  const create = async (item: Suggestion) => {
    setBusy(item.key)
    setError('')
    const json = await call<{ editHref?: string }>('/api/template-libraries/create-template', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ library: item.library, item: item.slug }),
    }).catch(() => ({ ok: false }) as { ok?: boolean; error?: string; editHref?: string })
    if (json.ok === false || !json.editHref) {
      setError(json.error || 'The draft could not be created.')
      setBusy('')
      return
    }
    window.location.assign(json.editHref)
  }

  const forget = async () => {
    const json = await call<{ taste?: Taste }>('/api/admin-design-assist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'forget' }) })
    if (json.ok !== false && json.taste) setInfo((cur) => (cur ? { ...cur, taste: json.taste as Taste } : cur))
  }

  const keyed = info ? Object.values(info.providers).some(Boolean) : true
  const taste = info?.taste
  const remembered = taste ? taste.notes.length + taste.liked.length + taste.sites.length : 0
  const field = (label: string, node: React.ReactNode) => <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>{label}{node}</label>

  return (
    <section aria-label="Find a design" className="eg-hub-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 680 }}>
      <strong>Find a design</strong>
      <p style={{ margin: 0, fontSize: 13 }}>
        Tell the assistant what you need and what you like. It picks the closest ready-made examples from your template libraries. A pick becomes a switched-off draft in the visual builder, using your theme, ready to change.
      </p>
      {!keyed ? <p role="alert" style={{ margin: 0, fontSize: 13 }}>Add an AI key under Settings, Integrations, AI to use the assistant.</p> : null}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {field('What do you need?', (
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {(info?.kinds ?? Object.keys(KIND_LABELS)).map((k) => <option key={k} value={k}>{KIND_LABELS[k] ?? k}</option>)}
          </select>
        ))}
        {field('AI provider', (
          <select value={provider} onChange={(e) => setProvider(e.target.value)}>
            {AI_PROVIDERS.filter((p) => info?.providers?.[p]).map((p) => <option key={p} value={p}>{AI_PROVIDER_NAMES[p]}</option>)}
          </select>
        ))}
      </div>
      {field('What do you like? (optional)', <textarea rows={3} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Clean, lots of white space, big product pictures, a sticky menu" />)}
      {field('A site whose look you like, or your old site (optional)', <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />)}
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" className={templateButtonClass} disabled={!!busy || !keyed} onClick={() => void suggest()}>{busy === 'suggest' ? 'Looking...' : 'Suggest designs'}</button>
        <button type="button" className={templateButtonClass} onClick={onClose}>Close</button>
      </div>
      {error ? <p role="alert" style={{ color: '#b91c1c', margin: 0, fontSize: 13 }}>{error}</p> : null}

      {results.length > 0 ? (
        <ul aria-label="Suggested designs" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {results.map((item) => (
            <li key={item.key} className="eg-hub-panel" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {/* The preview is served by our own library route, never straight from GitHub. */}
              <img src={item.previewUrl} alt="" width={160} style={{ maxWidth: '100%', height: 'auto', alignSelf: 'flex-start' }} />
              <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                <strong>{item.title}</strong>
                <span>{item.reason}</span>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className={templateButtonClass} disabled={!!busy} onClick={() => void create(item)}>{busy === item.key ? 'Creating...' : 'Create draft'}</button>
                  <button type="button" className={templateButtonClass} disabled={liked.includes(item.key)} onClick={() => void like(item)}>{liked.includes(item.key) ? 'Remembered' : 'I like this'}</button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {taste && remembered > 0 ? (
        <details style={{ fontSize: 13 }}>
          <summary>What the assistant remembers ({remembered})</summary>
          <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
            {taste.notes.map((n) => <li key={`n-${n}`}>{n}</li>)}
            {taste.liked.map((l) => <li key={`l-${l.key}`}>Liked: {l.title || l.key}</li>)}
            {taste.sites.map((s) => <li key={`s-${s.host}`}>Site: {s.host}{s.note ? ` (${s.note})` : ''}</li>)}
          </ul>
          <button type="button" className={templateButtonClass} onClick={() => void forget()}>Forget everything</button>
        </details>
      ) : null}
    </section>
  )
}

export default FindDesign
