'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Row = { id: string; name: string; hasKey: boolean; editableModel: boolean; model: string; defaultModel: string; url: string; defaultUrl: string | null; hint: string }

const post = async (body: unknown): Promise<{ keyDropped?: boolean; key?: string }> => {
  const res = await fetch('/api/admin-ai-providers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = (await res.json().catch((): null => null)) as { error?: string; keyDropped?: boolean; key?: string } | null
  if (!res.ok) throw new Error(data?.error ?? 'Could not save.')
  return data ?? {}
}

export function AiProvidersSection() {
  const router = useRouter()
  const [rows, setRows] = useState<Row[]>([])
  const [preferred, setPreferred] = useState('')
  const [chosen, setChosen] = useState('gemini')
  // null until something is typed, so the fields follow the saved values.
  const [typed, setDraft] = useState<{ key: string; model: string; url: string } | null>(null)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const [shown, setShown] = useState<{ id: string; key: string } | null>(null)
  const [deleting, setDeleting] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin-ai-providers')
    if (!res.ok) throw new Error('Could not load the providers. Reload the page.')
    const data = (await res.json()) as { providers: Row[]; preferred: string }
    setRows(data.providers)
    setPreferred(data.preferred)
  }, [])

  useEffect(() => {
    load()
      .then(() => setBusy(false))
      .catch((e: Error) => setMessage(e.message))
  }, [load])

  const row = rows.find((r) => r.id === chosen)
  const draft = typed ?? { key: '', model: row?.model ?? '', url: row?.url ?? '' }

  const run = async (body: unknown, done: string) => {
    setBusy(true)
    setMessage('')
    try {
      const result = await post(body)
      await load()
      setDraft(null)
      setShown(null)
      setDeleting('')
      // The Claude and OpenAI keys live on the settings row around this list: fetch it again so its Save is not refused.
      router.refresh()
      setMessage(result.keyDropped ? 'Saved. The address changed, so type the key again.' : done)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save.')
    }
    setBusy(false)
  }

  const connected = rows.filter((r) => r.hasKey)

  const view = async (id: string) => {
    if (shown?.id === id) return setShown(null)
    setMessage('')
    try {
      setShown({ id, key: (await post({ provider: id, reveal: true })).key ?? '' })
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not show the key.')
    }
  }
  const select = (id: string) => {
    setChosen(id)
    setDraft(null)
    setMessage('')
  }
  const edit = (id: string) => {
    select(id)
    document.getElementById('ai-provider-key')?.focus()
  }

  return (
    // Enter in a box here must not submit the settings form around it.
    <div style={{ maxWidth: 760 }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && e.preventDefault()}>
      <h4>Saved keys</h4>
      {connected.length ? (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {connected.map((r) => (
            <li key={r.id} style={{ marginBottom: 8 }}>
              <strong>{r.name}</strong>{' '}
              <button type="button" className="btn" disabled={busy} onClick={() => view(r.id)} aria-label={`${shown?.id === r.id ? 'Hide' : 'View'} the ${r.name} key`}>
                {shown?.id === r.id ? 'Hide' : 'View'}
              </button>{' '}
              <button type="button" className="btn" disabled={busy} onClick={() => edit(r.id)} aria-label={`Edit ${r.name}`}>
                Edit
              </button>{' '}
              <button
                type="button"
                className="btn"
                disabled={busy}
                // No model or address: deleting a key leaves them as saved.
                onClick={() => (deleting === r.id ? run({ provider: r.id, model: r.model, url: r.url, remove: true }, 'Key deleted.') : setDeleting(r.id))}
                aria-label={deleting === r.id ? `Confirm deleting the ${r.name} key` : `Delete the ${r.name} key`}
              >
                {deleting === r.id ? 'Confirm delete' : 'Delete'}
              </button>
              {shown?.id === r.id ? <code style={{ display: 'block', wordBreak: 'break-all', marginTop: 4 }}>{shown.key}</code> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p>No keys saved yet.</p>
      )}
      <h4>Add or edit a key</h4>
      <label htmlFor="ai-preferred">Use by default</label>
      <select id="ai-preferred" value={preferred} disabled={busy} onChange={(e) => run({ preferred: e.target.value }, 'Saved.')}>
        <option value="">First one with a key</option>
        {connected.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <label htmlFor="ai-provider">Provider</label>
      <select
        id="ai-provider"
        value={chosen}
        disabled={busy}
        onChange={(e) => select(e.target.value)}
      >
        {rows.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
            {r.hasKey ? ' (key saved)' : ''}
          </option>
        ))}
      </select>
      {row ? (
        <>
          {row.hint ? <p>{row.hint}</p> : null}
          <label htmlFor="ai-provider-key">API key</label>
          <input
            id="ai-provider-key"
            type="password"
            autoComplete="off"
            value={draft.key}
            placeholder={row.hasKey ? 'A key is saved. Type to replace it.' : ''}
            onChange={(e) => setDraft({ ...draft, key: e.target.value })}
            style={{ width: '100%' }}
            disabled={busy}
          />
          {row.editableModel ? (
            <>
              <label htmlFor="ai-provider-model">Model</label>
              <input id="ai-provider-model" value={draft.model} placeholder={row.defaultModel} onChange={(e) => setDraft({ ...draft, model: e.target.value })} style={{ width: '100%' }} disabled={busy} />
            </>
          ) : null}
          {row.defaultUrl !== null ? (
            <>
              <label htmlFor="ai-provider-url">Address</label>
              <input id="ai-provider-url" type="url" value={draft.url} placeholder={row.defaultUrl} onChange={(e) => setDraft({ ...draft, url: e.target.value })} style={{ width: '100%' }} disabled={busy} />
            </>
          ) : null}
          <p>
            <button type="button" className="btn btn--primary" disabled={busy} onClick={() => run({ provider: row.id, ...draft }, `${row.name} saved.`)}>
              Save key
            </button>
          </p>
        </>
      ) : null}
      <p role="status">{message}</p>
    </div>
  )
}
