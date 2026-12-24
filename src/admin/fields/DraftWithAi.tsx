'use client'

import React, { useState } from 'react'
import { useFormFields } from '@/engine/ui'

import { draftContext, type DraftKind } from '@/features/ai/writing/fieldPrompt'

/** "Draft with AI" under an empty copy field. The draft lands in the field, to be read and saved by the person. */
export function DraftButton({ kind, context, onDraft }: { kind: DraftKind; context: () => string; onDraft: (text: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const draft = async () => {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin-ai-draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, context: context() }), cache: 'no-store' })
      const data = (await response.json().catch((): null => null)) as { text?: string; error?: string } | null
      if (response.ok && data?.text) onDraft(data.text)
      else setError(data?.error || 'It could not be drafted. Try again.')
    } catch {
      setError('It could not be drafted. Check your connection and try again.')
    }
    setBusy(false)
  }
  return (
    <div>
      <button type="button" className="btn" disabled={busy} onClick={() => void draft()}>
        {busy ? 'Drafting…' : '✨ Draft with AI'}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

/** The same button inside an edit form: it writes from what the form already says. */
export function FormDraftButton({ kind, onDraft }: { kind: DraftKind; onDraft: (text: string) => void }) {
  const fields = useFormFields(([state]) => state)
  return <DraftButton kind={kind} context={() => draftContext(Object.fromEntries(Object.entries(fields ?? {}).map(([path, field]) => [path, (field as { value?: unknown })?.value])))} onDraft={onDraft} />
}
