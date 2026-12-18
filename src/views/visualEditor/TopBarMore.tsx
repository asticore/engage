'use client'

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import './topbar.css'

/** Below this width the lower-priority top bar buttons move into the "More" menu. */
export const COMPACT_TOPBAR_QUERY = '(max-width: 1599px)'

const subscribe = (notify: () => void): (() => void) => {
  try {
    const mq = window.matchMedia(COMPACT_TOPBAR_QUERY)
    mq.addEventListener('change', notify)
    return () => mq.removeEventListener('change', notify)
  } catch {
    return () => {}
  }
}
const snapshot = (): boolean => {
  try {
    return window.matchMedia(COMPACT_TOPBAR_QUERY).matches
  } catch {
    return false
  }
}

/** True while the viewport is narrower than the full top bar needs. False on the server and without matchMedia. */
export function useCompactTopBar(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false)
}

export type TopBarMoreItem = { key: string; label: string; onSelect: () => void; disabled?: boolean }

/** Gear menu at the right end of the top bar: a button that opens a short list of actions. Closes on pick, outside click and Escape. */
export const TopBarMore: React.FC<{ items: TopBarMoreItem[] }> = ({ items }) => {
  const t = useAdminT()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Escape closes only the menu: stop it here so the editor does not also clear the selected element.
      event.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (items.length === 0) return null
  return (
    <div className="ve-more" ref={rootRef}>
      <button ref={buttonRef} type="button" className="ve-btn ve-btn--ghost ve-btn--icon ve-gear" aria-haspopup="menu" aria-expanded={open} aria-label={t('ve.top.settingsMenu')} title={t('ve.top.settingsMenu')} onClick={() => setOpen((o) => !o)}>
        {/* Three dots, not a gear: this is a menu of editor actions, and page settings live in the Settings tab. */}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div className="ve-more__menu" role="menu">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className="ve-more__item"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
