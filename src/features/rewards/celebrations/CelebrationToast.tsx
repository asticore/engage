'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import { fillCaption, momentForAction, pickCaption, type Caption } from './captions'
import type { Celebration } from './celebrate'
import { MascotArt } from './MascotArt'
import { MASCOT_NAME } from './poses'
import './celebration.css'

export { loadMascot } from './MascotArt'

export const SHOW_MS = 4000

export type CelebrationToastProps = { detail: Celebration; onDone: () => void }

const CONFETTI: CSSProperties[] = Array.from({ length: 14 }, (_, i) => ({
  insetInlineStart: `${(i * 37 + 5) % 96}%`,
  background: ['#ffc800', '#1cb0f6', '#ff4b4b', '#ffffff', '#58cc02'][i % 5],
  animationDelay: `-${((i * 0.31) % 1.7).toFixed(2)}s`,
  rotate: `${i * 47}deg`,
}))

let lastCaption: Caption | null = null

/** A card in the corner. Never modal and never takes focus; the timer waits while the pointer or focus is on it. */
export function CelebrationToast({ detail, onDone }: CelebrationToastProps) {
  const t = useAdminT()
  const card = useRef<HTMLDivElement>(null)
  const [caption] = useState(() => pickCaption(detail, lastCaption))
  const [announced, setAnnounced] = useState('')
  const [held, setHeld] = useState(false)
  const done = useRef(onDone)

  const values = { name: MASCOT_NAME, count: detail.count }
  const top = fillCaption(caption.top, values)
  const bottom = fillCaption(caption.bottom, values)

  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    lastCaption = caption
    // The top layer keeps the card above menus. Without popover support it is a plain fixed box.
    card.current?.showPopover?.()
    // Screen readers announce a status region only when its text changes after it exists.
    const timer = setTimeout(() => setAnnounced(`${top}. ${bottom}`), 100)
    return () => clearTimeout(timer)
  }, [caption, top, bottom])

  useEffect(() => {
    if (held) return
    const timer = setTimeout(() => done.current(), SHOW_MS)
    return () => clearTimeout(timer)
  }, [held])

  return (
    <div
      ref={card}
      popover="manual"
      className={`eg-celebration${detail.milestone ? ' eg-celebration--milestone' : ''}`}
      data-pose={caption.pose}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="eg-celebration__stage" aria-hidden="true">
        <div className="eg-celebration__rays" />
        {CONFETTI.map((style, i) => <i key={i} className="eg-celebration__confetti" style={style} />)}
      </div>
      <div className="eg-celebration__window"><MascotArt pose={caption.pose} icon={momentForAction(detail.action)} className="eg-celebration__art" /></div>
      <div className="eg-celebration__words" aria-hidden="true">
        <p className="eg-celebration__title">{top}</p>
        <p className="eg-celebration__line">{bottom}</p>
      </div>
      <span className="eg-celebration__status" role="status">{announced}</span>
      <button type="button" className="eg-celebration__close" aria-label={t('common.close')} onClick={() => done.current()}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
      </button>
    </div>
  )
}
