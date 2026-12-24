'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { dismissToast, TOAST_EVENT, toast, type ToastDetail, type ToastInput } from './toast'
import './toast.css'

const SHOW_MS = 5000

type Item = ToastInput & { id: number }

/** The one stack for every corner card. `children` are cards that manage themselves (milestones). */
export function ToastHost({ children }: { children?: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const stack = useRef<HTMLDivElement>(null)
  const next = useRef(0)

  useEffect(() => {
    const raise = () => {
      // Reopening moves the stack above any menu or popover opened since.
      if (stack.current?.matches?.(':popover-open')) stack.current.hidePopover()
      stack.current?.showPopover?.()
    }
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastDetail>).detail
      if ('dismiss' in detail) return setItems((list) => list.filter((item) => item.key !== detail.dismiss))
      const id = ++next.current
      setItems((list) => [...list.filter((item) => (detail.key ? item.key !== detail.key : item.text !== detail.text)), { ...detail, id }].slice(-4))
      raise()
    }
    raise()
    window.addEventListener(TOAST_EVENT, onToast)
    return () => window.removeEventListener(TOAST_EVENT, onToast)
  }, [])

  const drop = (id: number) => setItems((list) => list.filter((item) => item.id !== id))
  return (
    <div className="toast-stack" popover="manual" ref={stack}>
      {children}
      <div className="toast-list" role="status">
        {items.filter((item) => !item.error).map((item) => <Card item={item} key={item.id} onDone={() => drop(item.id)} />)}
      </div>
      <div className="toast-list" role="alert">
        {items.filter((item) => item.error).map((item) => <Card item={item} key={item.id} onDone={() => drop(item.id)} />)}
      </div>
    </div>
  )
}

/** Errors and sticky notices stay until closed. Others leave, but wait while pointed at or focused. */
function Card({ item, onDone }: { item: Item; onDone: () => void }) {
  const t = useAdminT()
  const [held, setHeld] = useState(false)
  const done = useRef(onDone)
  const stays = item.error || item.sticky

  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    if (held || stays) return
    const timer = window.setTimeout(() => done.current(), SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [held, stays])

  return (
    <div className={item.error ? 'toast-card toast-card--error' : 'toast-card'} onBlur={() => setHeld(false)} onFocus={() => setHeld(true)} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      <p className="toast-card__text">
        {item.href && !item.hrefLabel ? <a href={item.href}>{item.text}</a> : item.text}
        {item.href && item.hrefLabel ? <> <a href={item.href}>{item.hrefLabel}</a></> : null}
      </p>
      <button aria-label={t('common.close')} className="toast-card__close" onClick={onDone} type="button">
        <svg aria-hidden="true" height="12" viewBox="0 0 16 16" width="12">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
        </svg>
      </button>
    </div>
  )
}

/** A notice the server decides on (two-step deadline): shown while this is on the page. */
export function StickyToast({ text, href }: { text: string; href: string }): null {
  useEffect(() => {
    toast({ text, href, sticky: true, key: 'sticky' })
    return () => dismissToast('sticky')
  }, [text, href])
  return null
}
