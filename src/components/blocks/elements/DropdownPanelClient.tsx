'use client'

import React, { useEffect, useId, useRef, useState } from 'react'

import { useDisplayMoney } from '@/components/DisplayCurrencyContext'
import { useCart } from '@/engine/commerce/react'

import './dropdownPanel.css'

const PATHS: Record<string, string> = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2-7 5v1h14v-1c0-3-3-5-7-5Z',
  cart: 'M3 4h2l2.4 11h10.2l2-8H6.2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c-2.5 2.4-3.5 5.4-3.5 9s1 6.6 3.5 9m0-18c2.5 2.4 3.5 5.4 3.5 9s-1 6.6-3.5 9M3 12h18',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-2a7.6 7.6 0 0 0 0-2l2-1.5-2-3.4-2.3 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.6 6a7.6 7.6 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7.6 7.6 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5Z',
  calendar: 'M5 5h14v15H5V5Zm0 5h14M9 3v4m6-4v4',
  chevron: 'M6 9l6 6 6-6',
}

function Icon({ name }: { name: string }): React.ReactElement | null {
  const d = PATHS[name]
  if (!d) return null
  return (
    <svg className="eg-dd__icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

/** The live cart value on the button. Only mounted when the badge is on, so a page without a cart never reads it. */
function CartBadge({ kind }: { kind: 'cart-count' | 'cart-total' }): React.ReactElement | null {
  const { cart } = useCart()
  const money = useDisplayMoney()
  const count = (cart?.items ?? []).reduce((n, i) => n + (i.quantity || 0), 0)
  if (kind === 'cart-count') return count > 0 ? <span className="eg-dd__badge">{count}</span> : null
  return <span className="eg-dd__total">{money(cart?.subtotal ?? 0)}</span>
}

export function DropdownPanelClient(props: {
  label: string; icon: string; badge: string; mode: string; openOn: string; align: string; width: number; style: string; ariaLabel: string
  children: React.ReactNode
}): React.ReactElement {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement | null>(null)
  const button = useRef<HTMLButtonElement | null>(null)
  const id = useId()
  const canvas = props.mode === 'offcanvas-right' || props.mode === 'offcanvas-left' || props.mode === 'modal'

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus() }
    }
    const onDown = (e: MouseEvent): void => {
      if (!canvas && root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return (): void => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown) }
  }, [open, canvas])

  const hover = !canvas && props.openOn === 'hover'
  const cls = props.style === 'primary' ? 'btn btn--primary' : props.style === 'secondary' ? 'btn btn--secondary' : 'eg-dd__link'
  const width = Math.min(640, Math.max(200, Number(props.width) || 280))
  const badge = props.badge === 'cart-count' || props.badge === 'cart-total' ? props.badge : null

  return (
    <div
      ref={root}
      className={`eg-dd${open ? ' eg-dd--open' : ''}`}
      onMouseEnter={hover ? () => setOpen(true) : undefined}
      onMouseLeave={hover ? () => setOpen(false) : undefined}
    >
      <button ref={button} type="button" className={`eg-dd__button ${cls}`} aria-expanded={open} aria-controls={id} aria-label={props.ariaLabel || props.label || 'Open'} onClick={() => setOpen((o) => !o)}>
        <Icon name={props.icon} />
        {props.label ? <span>{props.label}</span> : null}
        {badge ? <CartBadge kind={badge} /> : null}
      </button>
      {canvas && open ? <div className="eg-dd__backdrop" onClick={() => setOpen(false)} /> : null}
      <div
        id={id}
        role={canvas ? 'dialog' : undefined}
        hidden={!open && !canvas}
        className={`eg-dd__panel eg-dd__panel--${canvas ? props.mode : `dropdown eg-dd__panel--${props.align === 'left' ? 'left' : 'right'}`}`}
        style={{ width: canvas ? `min(${width}px, 92vw)` : `${width}px` }}
        aria-hidden={!open}
      >
        {canvas ? <button type="button" className="eg-dd__close" aria-label="Close" onClick={() => setOpen(false)}>×</button> : null}
        {props.children}
      </div>
    </div>
  )
}
