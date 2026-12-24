'use client'

import { useEffect, useRef, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { cheerKey } from '@/features/rewards/milestones'
import { PASSIVE_ACTIONS } from '@/features/rewards/rewardActions'
import { setTotal, watchedSave } from './pointsStore'
import './points.css'

type Award = { id: number; action: string; itemId: string; points: number }
type Point = { x: number; y: number }

const SAVE_SETTLE_MS = 1200
const RETRY_MS = 3000
const ORIGIN_MAX_AGE_MS = 30000
const FLY_MS = 900
const STATIC_MS = 2000
const FLOAT_PX = 40

function isAward(value: unknown): value is Award {
  if (typeof value !== 'object' || value === null) return false
  const award = value as Record<string, unknown>
  return typeof award.id === 'number' && typeof award.action === 'string' && typeof award.itemId === 'string' && typeof award.points === 'number'
}

function readResponse(json: unknown): { total: number | null; awards: Award[] } {
  if (typeof json !== 'object' || json === null || (json as { on?: unknown }).on !== true) return { total: null, awards: [] }
  const body = json as { total?: unknown; awards?: unknown }
  return {
    total: typeof body.total === 'number' ? body.total : null,
    awards: Array.isArray(body.awards) ? body.awards.filter(isAward) : [],
  }
}

function visibleCounter(): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>('[data-points-counter]')) {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) return el
  }
  return null
}

function centreOf(rect: DOMRect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function makeSpan(text: string): HTMLSpanElement {
  const span = document.createElement('span')
  span.className = 'points-fly'
  span.textContent = text
  span.setAttribute('aria-hidden', 'true')
  return span
}

const moveTo = (point: Point): string => `translate(${point.x}px, ${point.y}px)`

/**
 * Mounted once in the admin layout. Watches successful saves, asks the server what they earned, updates the
 * points counter and fires `engage:celebrate`. It never sends a point value to the server.
 */
export function PointsListener({ total, lastId, fly: flies = true }: { total: number; lastId: number; fly?: boolean }) {
  const t = useAdminT()
  const [earned, setEarned] = useState(0)
  const lastIdRef = useRef(lastId)
  const fliesRef = useRef(flies)

  useEffect(() => {
    fliesRef.current = flies
  }, [flies])

  useEffect(() => {
    setTotal(total)
  }, [total])

  useEffect(() => {
    let active = true
    let origin: { rect: DOMRect; at: number } | null = null
    let checkTimer: number | undefined
    let retryTimer: number | undefined
    const flashTimers = new Set<number>()
    const flying = new Set<HTMLSpanElement>()

    const show = (span: HTMLSpanElement) => {
      document.body.appendChild(span)
      flying.add(span)
    }
    const drop = (span: HTMLSpanElement) => {
      span.remove()
      flying.delete(span)
    }

    const celebrate = (award: Award, milestone: boolean) => {
      window.dispatchEvent(new CustomEvent('engage:celebrate', { detail: { ...award, milestone } }))
    }

    const fly = (amount: number) => {
      const recent = origin !== null && Date.now() - origin.at <= ORIGIN_MAX_AGE_MS
      const from: Point = recent && origin ? centreOf(origin.rect) : { x: window.innerWidth - 32, y: window.innerHeight / 2 }
      const counter = visibleCounter()
      const text = `+${amount}`

      if (prefersReducedMotion()) {
        const at: Point = counter
          ? { x: centreOf(counter.getBoundingClientRect()).x, y: counter.getBoundingClientRect().bottom + 12 }
          : from
        const span = makeSpan(text)
        span.style.left = `${at.x}px`
        span.style.top = `${at.y}px`
        show(span)
        const timer = window.setTimeout(() => {
          flashTimers.delete(timer)
          drop(span)
        }, STATIC_MS)
        flashTimers.add(timer)
        return
      }

      const span = makeSpan(text)
      show(span)
      const end: Point = counter ? centreOf(counter.getBoundingClientRect()) : { x: from.x, y: from.y - FLOAT_PX }
      const frames: Keyframe[] = counter
        ? [
            { transform: moveTo(from), opacity: 1 },
            { transform: moveTo(end), opacity: 1, offset: 0.8 },
            { transform: moveTo(end), opacity: 0 },
          ]
        : [
            { transform: moveTo(from), opacity: 1 },
            { transform: moveTo(end), opacity: 0 },
          ]
      const animation = span.animate(frames, { duration: FLY_MS, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' })
      animation.onfinish = () => drop(span)
    }

    const check = async (attempt: number) => {
      let body: unknown
      try {
        const res = await fetch(`/api/admin-rewards?after=${lastIdRef.current}`, { cache: 'no-store', credentials: 'same-origin' })
        if (!res.ok) return
        body = await res.json()
      } catch {
        // A failed check is not worth a message: the next save asks again.
        return
      }
      if (!active) return

      const { total: nextTotal, awards } = readResponse(body)
      if (awards.length === 0) {
        if (attempt === 0) retryTimer = window.setTimeout((): void => void check(1), RETRY_MS)
        return
      }

      lastIdRef.current = Math.max(lastIdRef.current, ...awards.map((award) => award.id))
      if (nextTotal !== null) setTotal(nextTotal)

      let sum = 0
      for (const award of awards) {
        sum += award.points
        const milestone = cheerKey(award.action, award.itemId) !== undefined || award.action.startsWith('badge.')
        if (milestone || !(PASSIVE_ACTIONS as readonly string[]).includes(award.action)) celebrate(award, milestone)
      }
      setEarned(sum)
      if (sum > 0 && fliesRef.current) fly(sum)
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('button, [role=button], a') : null
      if (target) origin = { rect: target.getBoundingClientRect(), at: Date.now() }
    }

    const onSaved = (event: Event) => {
      const { url, method } = (event as CustomEvent<{ url: string; method: string }>).detail
      if (!watchedSave(new URL(url), method)) return
      window.clearTimeout(checkTimer)
      window.clearTimeout(retryTimer)
      checkTimer = window.setTimeout((): void => void check(0), SAVE_SETTLE_MS)
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('engage:admin-saved', onSaved)
    return () => {
      active = false
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('engage:admin-saved', onSaved)
      window.clearTimeout(checkTimer)
      window.clearTimeout(retryTimer)
      for (const timer of flashTimers) window.clearTimeout(timer)
      for (const span of flying) span.remove()
    }
  }, [])

  return (
    <div className="points-sr" role="status">
      {earned > 0 ? t('rewards.earned', { count: earned }) : ''}
    </div>
  )
}

export default PointsListener
