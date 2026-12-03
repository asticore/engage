/**
 * Per-person visual editor dock layout: which dock tabs are hidden and in what order they show.
 * Pure helpers (no I/O) so the editor, the My preferences screen and the tests share one rule set.
 *
 * Rules:
 * - Elements, Settings and Form can be moved but never hidden: clicking "+" or a block on the canvas switches
 *   to them, and the form builder needs its Form tab. Only Navigator and History can be hidden.
 * - Tabs the layout has never heard of (added later) show at the end.
 * - Unknown ids in a saved layout are ignored.
 */

export const EDITOR_DOCK_LAYOUT_PREF_KEY = 'editor-dock-layout'

export type DockTabId = 'elements' | 'settings' | 'form' | 'navigator' | 'history'

export const DEFAULT_DOCK_ORDER: readonly DockTabId[] = ['elements', 'settings', 'navigator', 'history', 'form']

/** Tabs a person may hide. */
export const HIDEABLE_DOCK_TABS: readonly DockTabId[] = ['navigator', 'history']

export type DockLayout = {
  /** Tab ids in the person's order. */
  order: string[]
  /** Hidden tab ids (only hideable ones are honoured). */
  hidden: string[]
}

export const EMPTY_DOCK_LAYOUT: DockLayout = { order: [], hidden: [] }

const known = (id: string): id is DockTabId => (DEFAULT_DOCK_ORDER as readonly string[]).includes(id)

const ids = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string' && known(v)))] : []

/** Cleans anything read from storage or a request body into a DockLayout. Never throws. */
export function sanitizeDockLayout(raw: unknown): DockLayout {
  if (!raw || typeof raw !== 'object') return { order: [], hidden: [] }
  const record = raw as Record<string, unknown>
  return {
    order: ids(record.order),
    hidden: ids(record.hidden).filter((id) => (HIDEABLE_DOCK_TABS as readonly string[]).includes(id)),
  }
}

export function isEmptyDockLayout(layout: DockLayout): boolean {
  return layout.order.length === 0 && layout.hidden.length === 0
}

export type DockTabView = { id: DockTabId; hidden: boolean }

/**
 * Orders the tabs that exist in this editor (`available`) by the saved layout. With `showHidden` false (the dock)
 * hidden tabs are dropped; with true (My preferences) every tab stays and is flagged.
 */
export function applyDockLayout(available: readonly DockTabId[], layout: DockLayout, showHidden: boolean): DockTabView[] {
  const hidden = new Set(layout.hidden)
  const rank = new Map(layout.order.map((id, index) => [id, index]))
  const view = available
    .map((id, index) => ({ id, index, hidden: hidden.has(id) }))
    .sort((a, b) => {
      const ra = rank.get(a.id)
      const rb = rank.get(b.id)
      if (ra !== undefined && rb !== undefined) return ra - rb
      if (ra !== undefined) return -1
      if (rb !== undefined) return 1
      return a.index - b.index
    })
    .map(({ id, hidden: isHidden }) => ({ id, hidden: isHidden }))
  return showHidden ? view : view.filter((tab) => !tab.hidden)
}

/** The layout that describes the tabs exactly as shown (used to save after a move or a switch). */
export function dockLayoutFromView(view: readonly DockTabView[]): DockLayout {
  return { order: view.map((tab) => tab.id), hidden: view.filter((tab) => tab.hidden).map((tab) => tab.id) }
}

/** Moves a tab to a new position. Returns the new view; moves past the ends do nothing. */
export function moveDockTab(view: readonly DockTabView[], id: DockTabId, to: number): DockTabView[] {
  const from = view.findIndex((tab) => tab.id === id)
  if (from < 0 || to < 0 || to >= view.length || from === to) return [...view]
  const next = [...view]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved as DockTabView)
  return next
}

/** Flips one tab's hidden flag; tabs that cannot be hidden are left alone. */
export function toggleDockTab(view: readonly DockTabView[], id: DockTabId): DockTabView[] {
  if (!(HIDEABLE_DOCK_TABS as readonly string[]).includes(id)) return [...view]
  return view.map((tab) => (tab.id === id ? { ...tab, hidden: !tab.hidden } : tab))
}
