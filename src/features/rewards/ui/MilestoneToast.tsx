'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import './milestones.css'

export const SHOW_MS = 6000

const COLOURS = ['sky', 'leaf', 'sun', 'flame', 'berry', 'coral']
const BURST: CSSProperties[] = Array.from({ length: 12 }, (_, i) => ({ rotate: `${i * 30}deg`, color: `var(--ac-${COLOURS[i % COLOURS.length]})` }))

/** A small card in the corner. It never takes focus, and waits while the pointer or the focus is on it. */
/** `download` is given for a level-up: the biggest card, which stays longer and offers the picture. */
export function MilestoneToast({ title, onDone, download }: { title: string; onDone: () => void; download?: () => void }) {
  const t = useAdminT()
  const done = useRef(onDone)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    if (held) return
    const timer = window.setTimeout(() => done.current(), download ? SHOW_MS * 2 : SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [download, held])

  return (
    <div
      className={download ? 'milestone milestone--big' : 'milestone'}
      onBlur={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      {/* The picture. The mascot (63ar) goes here in place of the star. */}
      <div aria-hidden="true" className="milestone__art">
        {BURST.map((style, i) => (
          <i className="milestone__ray" key={i} style={style} />
        ))}
        <svg className="milestone__star" focusable="false" viewBox="0 0 24 24">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.4 1.3-6.6L2.5 9.4l6.6-.8z" fill="currentColor" />
        </svg>
      </div>
      <div className="milestone__body">
        <p className="milestone__title">{title}</p>
        {download ? (
          <button className="milestone__download" onClick={download} type="button">
            {t('rewards.level.download')}
          </button>
        ) : null}
      </div>
      <button aria-label={t('common.close')} className="milestone__close" onClick={() => done.current()} type="button">
        <svg aria-hidden="true" height="12" viewBox="0 0 16 16" width="12">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
        </svg>
      </button>
    </div>
  )
}
