'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { BlockOp } from './blockSync'
import type { PollResult, PublicMember } from './roomState'

/** How often an editor asks the room for news (and refreshes its own presence). */
export const POLL_MS = 2500

export type CoEditHandle = {
  /** undefined = still finding out, false = off (use the edit lock), true = on. */
  available: boolean | undefined
  /** Everyone else in the document. */
  others: PublicMember[]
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
  /** The room restarted or this editor fell too far behind: reload the document to catch up. */
  onResync?: () => void
}

const newClientId = (): string => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const IDLE_HANDLE: CoEditHandle = { available: undefined, others: [], clientId: '', pushOps: () => {}, pushSaved: () => {} }

/** Joins the document's co-editing room, keeps presence fresh, and hands remote edits to the caller. Never throws. */
export function useCoEditing(options: Options): CoEditHandle {
  const { collection, id, enabled = true } = options
  const [available, setAvailable] = useState<boolean | undefined>(undefined)
  const [others, setOthers] = useState<PublicMember[]>([])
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

  const call = useCallback(
    async (action: string, extra: Record<string, unknown> = {}): Promise<(PollResult & { available?: boolean }) | null> => {
      try {
        const res = await fetch('/api/admin-co-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ collection, id, action, clientId, ...extra }),
        })
        if (!res.ok) return null
        return (await res.json()) as PollResult & { available?: boolean }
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

    const take = (data: PollResult) => {
      sinceRef.current = data.seq
      epochRef.current = data.epoch
      setOthers(data.members.filter((m) => m.clientId !== clientId))
      if (data.resync) cbRef.current.onResync?.()
      for (const event of data.events) {
        if (event.kind === 'ops') cbRef.current.onRemoteOps?.(event.ops)
        else cbRef.current.onRemoteSaved?.(event.updatedAt)
      }
    }

    const tick = async () => {
      if (stopped) return
      const data = await call('poll', { since: sinceRef.current, epoch: epochRef.current, selected: selectedRef.current ?? null })
      if (stopped) return
      if (data && data.available) take(data)
      timer = setTimeout(tick, POLL_MS)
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
      timer = setTimeout(tick, POLL_MS)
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
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      window.removeEventListener('pagehide', leave)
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
