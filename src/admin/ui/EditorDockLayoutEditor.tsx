'use client'

import React, { useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import {
  type DockTabId,
  type DockTabView,
  HIDEABLE_DOCK_TABS,
  dockLayoutFromView,
  moveDockTab,
  toggleDockTab,
} from '@/features/editorDock/dockLayout'
import type { UiStringKey } from '@/features/uiStrings/keys'

const TAB_LABEL_KEYS: Record<DockTabId, UiStringKey> = {
  elements: 've.tab.elements',
  settings: 've.tab.settings',
  navigator: 've.tab.navigator',
  history: 've.tab.history',
  form: 've.tab.form',
}

/**
 * My preferences > Editor tabs. Each person orders the visual editor dock tabs and hides Navigator or History.
 * Saved per person, never for the site. The editor reads it when it opens.
 */
export function EditorDockLayoutEditor({ initial }: { initial: DockTabView[] }) {
  const t = useAdminT()
  const [view, setView] = useState(initial)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  const post = async (body: unknown): Promise<boolean> => {
    setStatus('saving')
    try {
      const res = await fetch('/api/editor-dock-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(String(res.status))
      setStatus('saved')
      return true
    } catch {
      setStatus('error')
      return false
    }
  }

  const save = async (next: DockTabView[]) => {
    setView(next)
    await post(dockLayoutFromView(next))
  }

  const reset = async () => {
    if (await post({})) window.location.reload()
  }

  return (
    <div className="my-prefs__sidebar">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {view.map((tab, index) => {
          const label = t(TAB_LABEL_KEYS[tab.id])
          const canHide = (HIDEABLE_DOCK_TABS as readonly string[]).includes(tab.id)
          return (
            <li key={tab.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', opacity: tab.hidden ? 0.55 : 1 }}>
              <label style={{ flex: 1, display: 'flex', gap: 8, alignItems: 'center' }}>
                <input checked={!tab.hidden} disabled={!canHide} onChange={() => save(toggleDockTab(view, tab.id))} type="checkbox" />
                {label}
              </label>
              <button aria-label={`${t('profile.sidebarMoveUp')}: ${label}`} disabled={index === 0} onClick={() => save(moveDockTab(view, tab.id, index - 1))} type="button">↑</button>
              <button aria-label={`${t('profile.sidebarMoveDown')}: ${label}`} disabled={index === view.length - 1} onClick={() => save(moveDockTab(view, tab.id, index + 1))} type="button">↓</button>
            </li>
          )
        })}
      </ul>
      <p>
        <button className="btn" onClick={reset} type="button">{t('profile.sidebarReset')}</button>{' '}
        <span aria-live="polite">{status === 'saved' ? t('profile.sidebarSaved') : status === 'error' ? t('profile.sidebarError') : ''}</span>
      </p>
    </div>
  )
}

export default EditorDockLayoutEditor
