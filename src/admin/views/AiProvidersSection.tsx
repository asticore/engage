'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Row = { id: string; name: string; hasKey: boolean; editableModel: boolean; model: string; defaultModel: string; url: string; defaultUrl: string | null; hint: string }

const post = async (body: unknown): Promise<{ keyDropped?: boolean }> => {
  const res = await fetch('/api/admin-ai-providers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = (await res.json().catch((): null => null)) as { error?: string; keyDropped?: boolean } | null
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
      // The Claude and OpenAI keys live on the settings row around this list: fetch it again so its Save is not refused.
      router.refresh()
      setMessage(result.keyDropped ? 'Saved. The address changed, so type the key again.' : done)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save.')
    }
    setBusy(false)
  }

  const connected = rows.filter((r) => r.hasKey)

  return (
    // Enter in a box here must not submit the settings form around it.
    <div style={{ maxWidth: 760 }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && e.preventDefault()}>
      <p>Connected: {connected.length ? connected.map((r) => r.name).join(', ') : 'none yet'}.</p>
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
        onChange={(e) => {
          setChosen(e.target.value)
          setDraft(null)
          setMessage('')
        }}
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
            <button type="button" disabled={busy} onClick={() => run({ provider: row.id, ...draft }, 'Saved.')}>
              Save provider
            </button>{' '}
            {row.hasKey ? (
              <button type="button" disabled={busy} onClick={() => run({ provider: row.id, model: draft.model, url: draft.url, remove: true }, 'Key removed.')}>
                Remove key
              </button>
            ) : null}
          </p>
        </>
      ) : null}
      <p role="status">{message}</p>
    </div>
  )
}
