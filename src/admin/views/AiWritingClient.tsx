'use client'

import React, { useEffect, useState } from 'react'

import { toast } from '@/admin/ui/toast'
import { AiProvidersSection } from './AiProvidersSection'
import { AiSkillsSection } from './AiSkillsSection'

const PLACEHOLDER = `[avoid]
best-in-class
world-class

[allow]
robust

[rules]
Say customers, never users.
Use British spelling.

[samples]
Paste one to three short passages your brand really wrote.`

export function AiWritingClient() {
  const [text, setText] = useState('')
  const [builtIn, setBuiltIn] = useState<string[]>([])
  const [max, setMax] = useState(7000)
  const [status, setStatus] = useState<'loading' | 'idle' | 'saving' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let live = true
    fetch('/api/admin-ai-writing')
      .then((r) => r.json())
      .then((d: { text?: string; builtIn?: string[]; max?: number }) => {
        if (!live) return
        setText(d.text ?? '')
        setBuiltIn(d.builtIn ?? [])
        setMax(d.max ?? 7000)
        setStatus('idle')
      })
      .catch(() => {
        if (live) {
          setLoadError('Could not load the rules.')
          setStatus('error')
        }
      })
    return () => {
      live = false
    }
  }, [])

  const save = async () => {
    setStatus('saving')
    try {
      const res = await fetch('/api/admin-ai-writing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      const data = (await res.json().catch((): null => null)) as { error?: string } | null
      if (!res.ok) throw new Error(data?.error ?? 'Could not save.')
      toast({ text: 'Saved.' })
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : 'Could not save.', error: true })
    } finally {
      setStatus('idle')
    }
  }

  return (
    <>
      <div style={{ maxWidth: 760, padding: '1rem' }}>
        <h1>AI writing rules</h1>
        <p>
          Every AI task that writes copy (blog builder, chatbot, page builder, assistant, site planner) follows these on top of the built-in rules. The built-in
          list of stock phrases is updated with each release. Your edits add to it or allow words from it, and are never overwritten by an update.
        </p>
        <p>
          Use these headings, each on its own line: <code>[avoid]</code> words never to use, one per line. <code>[allow]</code> built-in words that suit your brand.{' '}
          <code>[rules]</code> house rules. <code>[samples]</code> real copy the AI should sound like, never copy. Your brand voice (on this tab, above) still applies.
        </p>
        <label htmlFor="ai-writing-rules">Rules</label>
        <textarea
          id="ai-writing-rules"
          value={text}
          maxLength={max}
          rows={18}
          placeholder={PLACEHOLDER}
          onChange={(e) => {
            setText(e.target.value)
            setStatus('idle')
          }}
          style={{ width: '100%', fontFamily: 'inherit' }}
          disabled={status === 'loading'}
        />
        <p>
          <button type="button" onClick={save} disabled={status === 'loading' || status === 'saving'}>
            {status === 'saving' ? 'Saving...' : 'Save'}
          </button>{' '}
          {loadError ? <span role="status">{loadError}</span> : null}
        </p>
        <details>
          <summary>Built-in phrases the AI avoids ({builtIn.length})</summary>
          <p>{builtIn.join(', ')}</p>
        </details>
      </div>
      <AiProvidersSection />
      <AiSkillsSection />
    </>
  )
}
