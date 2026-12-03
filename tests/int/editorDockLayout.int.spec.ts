import { describe, expect, it } from 'vitest'

import {
  applyDockLayout,
  dockLayoutFromView,
  moveDockTab,
  sanitizeDockLayout,
  toggleDockTab,
} from '@/features/editorDock/dockLayout'

const all = ['elements', 'settings', 'navigator', 'history'] as const

describe('editor dock layout', () => {
  it('keeps the default order with an empty layout', () => {
    expect(applyDockLayout(all, sanitizeDockLayout(null), false).map((t) => t.id)).toEqual([...all])
  })

  it('orders tabs and puts unplaced tabs after the placed ones', () => {
    const layout = sanitizeDockLayout({ order: ['navigator', 'elements'] })
    expect(applyDockLayout(all, layout, false).map((t) => t.id)).toEqual(['navigator', 'elements', 'settings', 'history'])
  })

  it('hides Navigator and History but never Elements, Settings or Form', () => {
    const layout = sanitizeDockLayout({ hidden: ['navigator', 'history', 'elements', 'settings', 'form'] })
    expect(layout.hidden).toEqual(['navigator', 'history'])
    expect(applyDockLayout(all, layout, false).map((t) => t.id)).toEqual(['elements', 'settings'])
    expect(applyDockLayout(all, layout, true)).toHaveLength(4)
  })

  it('only shows tabs the editor has (no History without a history panel)', () => {
    const layout = sanitizeDockLayout({ order: ['history', 'settings'] })
    expect(applyDockLayout(['elements', 'settings', 'navigator'], layout, false).map((t) => t.id)).toEqual(['settings', 'elements', 'navigator'])
  })

  it('moves, toggles and round-trips through dockLayoutFromView', () => {
    let view = applyDockLayout(all, sanitizeDockLayout(null), true)
    view = moveDockTab(view, 'history', 0)
    view = toggleDockTab(view, 'navigator')
    view = toggleDockTab(view, 'elements')
    const layout = dockLayoutFromView(view)
    expect(layout).toEqual({ order: ['history', 'elements', 'settings', 'navigator'], hidden: ['navigator'] })
    expect(applyDockLayout(all, layout, false).map((t) => t.id)).toEqual(['history', 'elements', 'settings'])
  })

  it('ignores moves past the ends and cleans bad input', () => {
    const view = applyDockLayout(all, sanitizeDockLayout(null), true)
    expect(moveDockTab(view, 'elements', -1).map((t) => t.id)).toEqual([...all])
    expect(sanitizeDockLayout({ order: [1, 'bogus', 'settings', 'settings'], hidden: 'x' })).toEqual({ order: ['settings'], hidden: [] })
  })
})
