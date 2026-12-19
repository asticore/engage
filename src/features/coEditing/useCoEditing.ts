'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { BlockOp } from './blockSync'
import type { PollResult, PublicMember } from './roomState'

/** How often an editor asks the room for news (and refreshes its own presence) while someone else is in the document. */
export const POLL_MS = 2500
/** Alone in the document: ask less often. A newcomer is still seen within this time. */
export const ALONE_POLL_MS = 8000
/** Tab in the background: only keep presence alive (the room drops a silent member after 45 seconds). */
export const HIDDEN_POLL_MS = 30000

/** Wait before the next poll: fast only when it matters, so an open editor costs few requests. */
export function nextPollDelay(hidden: boolean, othersCount: number): number {
  if (hidden) return HIDDEN_POLL_MS
  return othersCount > 0 ? POLL_MS : ALONE_POLL_MS
}

export type CoEditHandle = {
  /** undefined = still finding out, false = off (use the edit lock), true = on. */
  available: boolean | undefined
  /** Every other window in the document, including the same account in another tab or screen (`self`). */
  others: CoEditMember[]
  clientId: string
  pushOps: (ops: BlockOp[]) => void
  pushSaved: (updatedAt: string) => void
}

type Options = {
  collection: string
  id?: number
  enabled?: boolean
  /** Block key the person has selected (shown to others). */
  selectedKey?: string | null
  onRemoteOps?: (ops: BlockOp[]) => void
  onRemoteSaved?: (updatedAt: string) => void
  /** The room restarted or this editor fell too far behind. `othersPresent`: someone else is in the document now. */
  onResync?: (othersPresent: boolean) => void
}

export type CoEditMember = PublicMember & { self?: boolean }

const newClientId = (): string => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const IDLE_HANDLE: CoEditHandle = { available: undefined, others: [], clientId: '', pushOps: () => {}, pushSaved: () => {} }

/** Joins the document's co-editing room, keeps presence fresh, and hands remote edits to the caller. Never throws. */
export function useCoEditing(options: Options): CoEditHandle {
  const { collection, id, enabled = true } = options
  const [available, setAvailable] = useState<boolean | undefined>(undefined)
  const [others, setOthers] = useState<CoEditMember[]>([])
  const [clientId] = useState(newClientId)
  const sinceRef = useRef(0)
  const epochRef = useRef<string | undefined>(undefined)
  const selectedRef = useRef<string | null | undefined>(options.selectedKey)
  const cbRef = useRef(options)
  useEffect(() => {
    cbRef.current = options
    selectedRef.current = options.selectedKey
  })
  const onRef = useRef(false)
  const othersCountRef = useRef(0)

  const call = useCallback(
    async (action: string, extra: Record<string, unknown> = {}): Promise<(PollResult & { available?: boolean; you?: number | string | null }) | null> => {
      try {
        const res = await fetch('/api/admin-co-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ collection, id, action, clientId, ...extra }),
        })
        if (!res.ok) return null
        return (await res.json()) as PollResult & { available?: boolean; you?: number | string | null }
      } catch {
        return null
      }
    },
    [collection, id, clientId],
  )

  useEffect(() => {
    if (!id || !enabled) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const take = (data: PollResult & { you?: number | string | null }) => {
      sinceRef.current = data.seq
      epochRef.current = data.epoch
      const you = data.you ?? null
      const others: CoEditMember[] = data.members
        .filter((m) => m.clientId !== clientId)
        .map((m) => (you !== null && String(m.userId) === String(you) ? { ...m, self: true } : m))
      // Another window counts the same whether it is another person or the same account: fast polling, the
      // "Also editing" bar, block markers and the reload warning all treat it as a second editor.
      const people = others.length
      othersCountRef.current = people
      setOthers(others)
      if (data.resync) cbRef.current.onResync?.(people > 0)
      for (const event of data.events) {
        if (event.kind === 'ops') cbRef.current.onRemoteOps?.(event.ops)
        else cbRef.current.onRemoteSaved?.(event.updatedAt)
      }
    }

    let inFlight = false
    const tick = async () => {
      if (stopped || inFlight) return
      inFlight = true
      const data = await call('poll', { since: sinceRef.current, epoch: epochRef.current, selected: selectedRef.current ?? null })
      inFlight = false
      if (stopped) return
      if (data && data.available) take(data)
      timer = setTimeout(tick, nextPollDelay(document.visibilityState === 'hidden', othersCountRef.current))
    }
    // Coming back to the tab: catch up at once instead of waiting out the background delay.
    const onVisible = () => {
      if (stopped || !onRef.current || document.visibilityState !== 'visible') return
      if (timer) clearTimeout(timer)
      void tick()
    }

    ;(async () => {
      const data = await call('join')
      if (stopped) return
      if (!data || !data.available) {
        setAvailable(false)
        return
      }
      onRef.current = true
      setAvailable(true)
      take(data)
      timer = setTimeout(tick, nextPollDelay(document.visibilityState === 'hidden', othersCountRef.current))
    })()

    const leave = () => {
      if (!onRef.current) return
      const blob = new Blob([JSON.stringify({ collection, id, action: 'leave', clientId })], { type: 'application/json' })
      try {
        if (navigator.sendBeacon) navigator.sendBeacon('/api/admin-co-edit', blob)
        else void call('leave')
      } catch {
        // Leaving is best effort; the room drops a silent member after 45 seconds.
      }
    }
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', onVisible)
      leave()
      onRef.current = false
    }
  }, [call, collection, id, enabled, clientId])

  const pushOps = useCallback(
    (ops: BlockOp[]) => {
      if (!onRef.current || ops.length === 0) return
      void call('ops', { ops })
    },
    [call],
  )
  const pushSaved = useCallback(
    (updatedAt: string) => {
      if (!onRef.current) return
      void call('saved', { updatedAt })
    },
    [call],
  )

  if (!enabled) return IDLE_HANDLE
  return { available, others, clientId, pushOps, pushSaved }
}
