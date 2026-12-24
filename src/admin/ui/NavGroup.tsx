'use client'

/**
 * From-scratch replacement for `the vendor package`'s `NavGroup`.
 *
 * Simplification vs. the vendor's own version: the vendor persists each
 * group's open/closed state to the signed-in user's portal preferences
 * (`engine-preferences`) so it survives a reload. This version keeps it in
 * local component state only, seeded from the `isOpen` prop on first render.
 * Tracked in the plan doc as an intentional Phase-1 simplification - state
 * resets to `isOpen` on next login/reload instead of remembering the toggle.
 *
 * Stage 13 (WordPress-style collapsed rail): when the sidebar is in its
 * collapsed desktop-rail state, a group no longer dumps every one of its
 * entities flat into the rail (too many rows for ~50 entities across 5
 * groups - see the previous version of this file). Instead each group
 * collapses to ONE icon button (the area chip, see areaIcons.tsx), and hovering or focusing it reveals a `position: fixed` flyout
 * panel with the group's full entity list, labels and all - matching
 * https://wordpress.org/playground's own collapsed-admin-menu behavior.
 *
 * `position: fixed` (not `absolute`) is required here, not a style choice:
 * `.nav__scroll` (this component's actual DOM parent) has `overflow-y: auto`
 * on mobile, which per the CSS Overflow spec forces `overflow-x` to compute as
 * `auto` too even though it's never set explicitly - an `absolute` flyout would
 * get silently clipped at the rail's right edge. `fixed` escapes that clipping
 * entirely (its containing block is the viewport, not `.nav__scroll`) - safe
 * here because the rail only renders on desktop (`min-width: 769px`), where
 * `.nav` itself has no `transform` that would otherwise re-contain it (the
 * mobile off-canvas transform doesn't apply in this branch - see custom.css).
 *
 * The flyout's `<div>` is always mounted (never conditionally rendered) and
 * only its visibility toggles via a class - so a keyboard user tabbing onto
 * the trigger button (which opens it on focus) can continue tabbing straight
 * into the now-visible entity links, rather than hitting an empty DOM
 * subtree. Closing checks `e.relatedTarget` against the wrapper so moving
 * focus BETWEEN the trigger and its own flyout doesn't close it early.
 *
 * Known simplification: the flyout's position is computed once, when it
 * opens - if the sidebar's own scroll position changes while a flyout is
 * open (unlikely in the ~1s a pointer typically hovers), it will not
 * re-track. Not worth the extra scroll-listener plumbing for that edge case.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useNav } from '@/admin/context'
import type { AdminArea } from '@/admin/adminArea'
import { AreaIcon, type AreaIconName } from './areaIcons'

export const NavGroup: React.FC<{
  children: React.ReactNode
  isOpen?: boolean
  label: string
  /** The chip's colour, and its icon unless `icon` is given. */
  area?: AdminArea
  icon?: AreaIconName
  /** When given, the parent owns open state (accordion: one group open at a time). */
  onToggle?: () => void
}> = ({ area = 'system', children, icon = area, isOpen, label, onToggle }) => {
  const [localOpen, setLocalOpen] = useState(Boolean(isOpen))
  const controlled = typeof onToggle === 'function'
  const open = controlled ? Boolean(isOpen) : localOpen
  const { collapsed, isMobile } = useNav()
  const rail = collapsed && !isMobile

  const wrapRef = useRef<HTMLDivElement>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [flyoutOpen, setFlyoutOpen] = useState(false)
  // Pinned: opened by a click, stays open until clicked again, another group is opened, or a page is chosen.
  const [pinned, setPinned] = useState(false)
  const [flyoutPos, setFlyoutPos] = useState({ left: 0, top: 0 })

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = null
  }, [])

  const showFlyout = useCallback(() => {
    clearHideTimer()
    const rect = wrapRef.current?.getBoundingClientRect()
    if (rect) setFlyoutPos({ left: rect.right, top: rect.top })
    setFlyoutOpen(true)
  }, [clearHideTimer])

  const closeFlyout = useCallback(() => {
    clearHideTimer()
    setPinned(false)
    setFlyoutOpen(false)
  }, [clearHideTimer])

  // A short delay on hover-out, so the pointer can cross to the panel without it vanishing.
  const hideFlyout = useCallback(() => {
    if (pinned) return
    clearHideTimer()
    hideTimer.current = setTimeout(() => setFlyoutOpen(false), 250)
  }, [pinned, clearHideTimer])

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      if (pinned) return
      if (wrapRef.current && e.relatedTarget instanceof Node && wrapRef.current.contains(e.relatedTarget)) return
      setFlyoutOpen(false)
    },
    [pinned],
  )

  const togglePinned = useCallback(() => {
    if (pinned) {
      closeFlyout()
      return
    }
    showFlyout()
    setPinned(true)
    // Opening one group closes the pinned flyout of any other.
    window.dispatchEvent(new CustomEvent('nav-flyout:pin', { detail: wrapRef.current }))
  }, [pinned, closeFlyout, showFlyout])

  useEffect(() => {
    if (!pinned) return
    const onOtherPin = (e: Event): void => {
      if ((e as CustomEvent).detail !== wrapRef.current) closeFlyout()
    }
    const onDown = (e: MouseEvent): void => {
      if (e.target instanceof Node && wrapRef.current?.contains(e.target)) return
      closeFlyout()
    }
    window.addEventListener('nav-flyout:pin', onOtherPin)
    document.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('nav-flyout:pin', onOtherPin)
      document.removeEventListener('mousedown', onDown)
    }
  }, [pinned, closeFlyout])

  useEffect(() => clearHideTimer, [clearHideTimer])

  if (rail) {
    return (
      <div className="nav-group nav-group--rail" onBlur={handleBlur} onMouseEnter={showFlyout} onMouseLeave={hideFlyout} ref={wrapRef}>
        <button
          aria-expanded={flyoutOpen}
          aria-label={label}
          className="nav-group__rail-trigger"
          onClick={togglePinned}
          onFocus={showFlyout}
          type="button"
        >
          <span className="nav-group__chip" data-area={area}>
            <AreaIcon name={icon} size={20} />
          </span>
        </button>
        <div
          className={`nav-group__flyout${flyoutOpen ? ' nav-group__flyout--open' : ''}`}
          style={{ left: flyoutPos.left, top: flyoutPos.top }}
        >
          <div className="nav-group__flyout-label">{label}</div>
          <div
            className="nav-group__flyout-content"
            onClick={(e) => {
              // Choosing a page closes the panel.
              if (e.target instanceof Element && e.target.closest('a')) closeFlyout()
            }}
          >
            {children}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`nav-group${open ? ' nav-group--open' : ''}`}>
      <button
        aria-expanded={open}
        className="nav-group__toggle"
        onClick={() => (controlled ? onToggle?.() : setLocalOpen((prev) => !prev))}
        type="button"
      >
        <span className="nav-group__chip" data-area={area}>
          <AreaIcon name={icon} />
        </span>
        <span className="nav-group__label">{label}</span>
        <svg aria-hidden="true" className="nav-group__arrow" fill="none" height="12" viewBox="0 0 12 12" width="12">
          <path d="M4 2.5 7.5 6 4 9.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
        </svg>
      </button>
      {open && <div className="nav-group__content">{children}</div>}
    </div>
  )
}

export default NavGroup
