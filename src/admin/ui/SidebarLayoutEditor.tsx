'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { NAV_GROUP_KEYS } from '@/admin/i18n/navKeys'
import {
  type LayoutGroupView,
  layoutFromView,
  moveGroup,
  moveItem,
  toggleItem,
} from '@/features/adminNav/navLayout'

type Entity = { slug: string; label: string }

/**
 * My preferences > Sidebar. Each person hides and reorders their own left menu. Up/down buttons work by touch and
 * keyboard; items can also be dragged within their group. Saved per person, never for the site.
 */
export function SidebarLayoutEditor({ initial }: { initial: LayoutGroupView<Entity>[] }) {
  const t = useAdminT()
  const router = useRouter()
  const [view, setView] = useState(initial)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [dragging, setDragging] = useState<{ group: string; slug: string } | null>(null)

  const save = async (next: LayoutGroupView<Entity>[], reset = false) => {
    setView(next)
    setStatus('saving')
    try {
      const res = await fetch('/api/admin-nav-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reset ? {} : layoutFromView(next)),
      })
      if (!res.ok) throw new Error(String(res.status))
      setStatus('saved')
      router.refresh()
    } catch {
      setStatus('error')
    }
  }

  const groupName = (label: string): string => {
    const key = NAV_GROUP_KEYS[label]
    return key ? t(key) : label
  }

  const reset = async () => {
    setStatus('saving')
    try {
      const res = await fetch('/api/admin-nav-layout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      if (!res.ok) throw new Error(String(res.status))
      // Default order = the order the server sent first, minus any saved layout: reload to read it.
      setStatus('saved')
      router.refresh()
      window.location.reload()
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="my-prefs__sidebar">
      {view.map((group, gi) => (
        <fieldset className="my-prefs__nav-group" key={group.label}>
          <legend>
            {groupName(group.label)}
            <span className="my-prefs__nav-move">
              <button aria-label={`${t('profile.sidebarMoveUp')}: ${groupName(group.label)}`} disabled={gi === 0} onClick={() => save(moveGroup(view, group.label, gi - 1))} type="button">↑</button>
              <button aria-label={`${t('profile.sidebarMoveDown')}: ${groupName(group.label)}`} disabled={gi === view.length - 1} onClick={() => save(moveGroup(view, group.label, gi + 1))} type="button">↓</button>
            </span>
          </legend>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {group.entities.map((entity, ei) => (
              <li
                draggable
                key={entity.slug}
                onDragOver={(e) => dragging?.group === group.label && e.preventDefault()}
                onDragStart={() => setDragging({ group: group.label, slug: entity.slug })}
                onDrop={() => {
                  if (dragging && dragging.group === group.label && dragging.slug !== entity.slug) void save(moveItem(view, group.label, dragging.slug, ei))
                  setDragging(null)
                }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', opacity: entity.hidden ? 0.55 : 1 }}
              >
                <label style={{ flex: 1, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input checked={!entity.hidden} onChange={() => save(toggleItem(view, entity.slug))} type="checkbox" />
                  {entity.label}
                </label>
                <button aria-label={`${t('profile.sidebarMoveUp')}: ${entity.label}`} disabled={ei === 0} onClick={() => save(moveItem(view, group.label, entity.slug, ei - 1))} type="button">↑</button>
                <button aria-label={`${t('profile.sidebarMoveDown')}: ${entity.label}`} disabled={ei === group.entities.length - 1} onClick={() => save(moveItem(view, group.label, entity.slug, ei + 1))} type="button">↓</button>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
      <p>
        <button className="btn" onClick={reset} type="button">{t('profile.sidebarReset')}</button>{' '}
        <span aria-live="polite">{status === 'saved' ? t('profile.sidebarSaved') : status === 'error' ? t('profile.sidebarError') : ''}</span>
      </p>
    </div>
  )
}

export default SidebarLayoutEditor
