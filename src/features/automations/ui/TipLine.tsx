'use client'

import { useState } from 'react'

import { toast } from '@/admin/ui/toast'
import type { Tip } from '../tips'

/** One line: the tip, the recipe to switch on, and a way to dismiss it for good. */
export function TipLine({ tip, onChange }: { tip: Tip; onChange?: () => void }) {
  const [gone, setGone] = useState(false)
  const [busy, setBusy] = useState(false)
  if (gone) return null

  const post = async (payload: Record<string, unknown>, done: string): Promise<void> => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin-automations', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return toast({ text: body.error ?? 'That did not work. Try again.', error: true })
      if (done) toast({ text: done })
      setGone(true)
      onChange?.()
    } catch {
      toast({ text: 'Could not reach the site. Check your connection and try again.', error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <p className="au-tip">
      <span>{tip.text} Do this automatically?</span>
      <button type="button" className="btn btn--primary" disabled={busy} onClick={() => post({ action: 'recipe', key: tip.recipe, on: true }, 'Switched on. Turn it off any time under Settings > Automations.')}>Turn on: {tip.title}</button>
      <button type="button" className="btn" disabled={busy} onClick={() => post({ action: 'tip-off', kind: tip.kind }, '')}>Dismiss</button>
    </p>
  )
}
