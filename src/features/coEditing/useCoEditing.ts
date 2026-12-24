'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { BlockOp } from './blockSync'
import type { PollResult, PublicMember } from './roomState'

/** How often an editor asks the room for news (and refreshes its own presence) while someone else is in the document. */
export const POLL_MS = 2500
/** Wait before retrying after a failed request. */
const ERROR_RETRY_MS = 3000
/** Alone in the document: ask less often. A newcomer is still seen within this time. */
export const ALONE_POLL_MS = 8000
/** Typing in a form editor is reported at most this often, so the page's idle timeout sees it as work. */
export const ACTIVE_REPORT_MS = 60_000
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
  /** Set when an admin removed this window or the page's idle timeout did. Editing and saving stop. */
  removed: 'kicked' | 'idle' | null
  /** The page's idle timeout in milliseconds (0 = never). */
  idleMs: number
  /** Admin: remove a person from the page. */
  kick: (clientId: string) => void
  /** Admin: remove people who stop editing for this many minutes (0 = never). */
  setIdleMinutes: (minutes: number) => void
}

type Options = {
  collection: string
  id?: number
  enabled?: boolean
  /** Block key the person has selected (shown to others). */
  selectedKey?: string | null
  /** Form editors send no block edits: report typing instead, so a person at work is not removed as idle. */
  reportTyping?: boolean
  onRemoteOps?: (ops: BlockOp[]) => void
  onRemoteSaved?: (updatedAt: string) => void
  /** The room restarted or this editor fell too far behind. `othersPresent`: someone else is in the document now. */
  onResync?: (othersPresent: boolean) => void
}

export type CoEditMember = PublicMember & { self?: boolean }

/** Same people with the same colour and selection: keep the old list so nothing redraws. */
function sameMembers(a: CoEditMember[], b: CoEditMember[]): boolean {
  if (a.length !== b.length) return false
  return a.every((m, i) => m.clientId === b[i].clientId && m.label === b[i].label && m.photo === b[i].photo && m.color === b[i].color && m.selected === b[i].selected && m.self === b[i].self)
}

const newClientId = (): string => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const IDLE_HANDLE: CoEditHandle = { available: undefined, others: [], clientId: '', pushOps: () => {}, pushSaved: () => {}, removed: null, idleMs: 0, kick: () => {}, setIdleMinutes: () => {} }

/** Joins the document's co-editing room, keeps presence fresh, and hands remote edits to the caller. Never throws. */
export function useCoEditing(options: Options): CoEditHandle {
  const { collection, id, enabled = true } = options
  const [available, setAvailable] = useState<boolean | undefined>(undefined)
  const [others, setOthers] = useState<CoEditMember[]>([])
  const [clientId] = useState(newClientId)
  const [removed, setRemoved] = useState<'kicked' | 'idle' | null>(null)
  const [idleMs, setIdleMs] = useState(0)
  const sinceRef = useRef(0)
  const epochRef = useRef<string | undefined>(undefined)
  const selectedRef = useRef<string | null | undefined>(options.selectedKey)
  const cbRef = useRef(options)
  useEffect(() => {
    cbRef.current = options
    selectedRef.current = options.selectedKey
  })
  const selectedKey = options.selectedKey
  // The selection is part of what others see, so a change interrupts the held poll and reports it at once.
  useEffect(() => {
    abortRef.current?.abort()
  }, [selectedKey])
  const onRef = useRef(false)
  const othersCountRef = useRef(0)
  const pvRef = useRef<number | undefined>(undefined)
  const abortRef = useRef<AbortController | null>(null)

  const call = useCallback(
    async (action: string, extra: Record<string, unknown> = {}, signal?: AbortSignal): Promise<(PollResult & { available?: boolean; you?: number | string | null }) | null> => {
      try {
        const res = await fetch('/api/admin-co-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ collection, id, action, clientId, ...extra }),
          signal,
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
      setIdleMs(data.idleMs ?? 0)
      if (data.removed) {
        // Removed: stop polling and tell the editor, which then blocks saving.
        stopped = true
        onRef.current = false
        if (timer) clearTimeout(timer)
        setRemoved(data.removed)
        setOthers([])
        return
      }
      sinceRef.current = data.seq
      epochRef.current = data.epoch
      pvRef.current = data.pv
      const you = data.you ?? null
      const others: CoEditMember[] = data.members
        .filter((m) => m.clientId !== clientId)
        .map((m) => (you !== null && String(m.userId) === String(you) ? { ...m, self: true } : m))
      // Another window counts the same whether it is another person or the same account: fast polling, the
      // "Also editing" bar, block markers and the reload warning all treat it as a second editor.
      const people = others.length
      othersCountRef.current = people
      setOthers((prev) => (sameMembers(prev, others) ? prev : others))
      if (data.resync) cbRef.current.onResync?.(people > 0)
      for (const event of data.events) {
        if (event.kind === 'ops') cbRef.current.onRemoteOps?.(event.ops)
        else cbRef.current.onRemoteSaved?.(event.updatedAt)
      }
    }

    // Long poll: each request is held by the room until something changes (an edit, a save, someone joining, leaving
    // or selecting a block) or about 20 seconds pass, then the next one starts. Nothing is sent or redrawn while
    // nothing changes. A fast empty answer (an older server that ignores `wait`) falls back to the slow poll delay.
    let inFlight = false
    const tick = async () => {
      if (stopped || inFlight) return
      inFlight = true
      const controller = new AbortController()
      abortRef.current = controller
      const startedAt = Date.now()
      const data = await call('poll', { since: sinceRef.current, epoch: epochRef.current, pv: pvRef.current, wait: true, selected: selectedRef.current ?? null }, controller.signal)
      inFlight = false
      if (stopped) return
      // The selected block changed: the poll was cancelled so the room hears about it at once.
      if (controller.signal.aborted) {
        void tick()
        return
      }
      let changed = false
      if (data && data.available) {
        changed = data.events.length > 0 || data.resync || data.pv !== pvRef.current
        take(data)
      }
      const quick = Date.now() - startedAt < 1500
      timer = setTimeout(tick, !data ? ERROR_RETRY_MS : changed ? 0 : quick ? nextPollDelay(false, othersCountRef.current) : 0)
    }
    // Coming back to the tab: catch up at once.
    const onVisible = () => {
      if (stopped || !onRef.current || document.visibilityState !== 'visible') return
      if (timer) clearTimeout(timer)
      abortRef.current?.abort()
      if (!inFlight) void tick()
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
      abortRef.current?.abort()
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', onVisible)
      leave()
      onRef.current = false
    }
  }, [call, collection, id, enabled, clientId])

  const reportTyping = options.reportTyping === true
  useEffect(() => {
    if (!id || !enabled || !reportTyping) return
    let last = 0
    const onInput = () => {
      if (!onRef.current || Date.now() - last < ACTIVE_REPORT_MS) return
      last = Date.now()
      void call('active')
    }
    document.addEventListener('input', onInput, true)
    return () => document.removeEventListener('input', onInput, true)
  }, [call, id, enabled, reportTyping])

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

  const kick = useCallback(
    (target: string) => {
      void call('kick', { target })
    },
    [call],
  )
  const setIdleMinutes = useCallback(
    (minutes: number) => {
      void call('timeout', { minutes })
    },
    [call],
  )

  if (!enabled) return IDLE_HANDLE
  return { available, others, clientId, pushOps, pushSaved, removed, idleMs, kick, setIdleMinutes }
}
