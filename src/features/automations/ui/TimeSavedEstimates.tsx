'use client'

import React, { useState } from 'react'

import { formatMinutes, MAX_MINUTES, SAVED_KINDS, type Estimates } from '@/features/timeSaved/model'

type Props = { estimates: Estimates; savedMinutes: number; busy: boolean; onSave: (estimates: Estimates) => void }

/** The minutes behind "Engage saved you ...", shown and editable so the number is honest. */
export function TimeSavedEstimates({ estimates, savedMinutes, busy, onSave }: Props) {
  const [draft, setDraft] = useState<Estimates>(estimates)
  return (
    <details>
      <summary className="au-heading">Time saved this month: {formatMinutes(savedMinutes)}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave(draft)
        }}
      >
        <p className="text-muted">Minutes each one would have taken you by hand.</p>
        {SAVED_KINDS.map((k) => (
          <label key={k.key} className="au-estimate">
            <span>{k.label}</span>
            <input type="number" min={0} max={MAX_MINUTES} step={1} required value={Number.isNaN(draft[k.key]) ? '' : draft[k.key]} onChange={(e) => setDraft({ ...draft, [k.key]: e.target.valueAsNumber })} />
          </label>
        ))}
        <button type="submit" className="btn" disabled={busy}>Save estimates</button>
      </form>
    </details>
  )
}
