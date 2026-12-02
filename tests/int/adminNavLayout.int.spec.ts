import { describe, expect, it } from 'vitest'

import { applyNavLayout, layoutFromView, moveGroup, moveItem, sanitizeNavLayout, toggleItem } from '@/features/adminNav/navLayout'

const groups = [
  { label: 'Content', entities: [{ slug: 'pages' }, { slug: 'posts' }, { slug: 'media' }] },
  { label: 'Shop', entities: [{ slug: 'products' }, { slug: 'orders' }] },
]

describe('admin nav layout', () => {
  it('keeps the default order with an empty layout', () => {
    const view = applyNavLayout(groups, sanitizeNavLayout(null), false)
    expect(view.map((g) => g.label)).toEqual(['Content', 'Shop'])
    expect(view[0]?.entities.map((e) => e.slug)).toEqual(['pages', 'posts', 'media'])
  })

  it('orders groups and items', () => {
    const layout = sanitizeNavLayout({ groups: ['Shop', 'Content'], items: { Content: ['media', 'pages'] } })
    const view = applyNavLayout(groups, layout, false)
    expect(view.map((g) => g.label)).toEqual(['Shop', 'Content'])
    // posts was never placed, so it follows the placed items
    expect(view[1]?.entities.map((e) => e.slug)).toEqual(['media', 'pages', 'posts'])
  })

  it('hides items and drops groups left empty, but the editor view keeps them flagged', () => {
    const layout = sanitizeNavLayout({ hidden: ['products', 'orders', 'posts'] })
    const view = applyNavLayout(groups, layout, false)
    expect(view.map((g) => g.label)).toEqual(['Content'])
    expect(view[0]?.entities.map((e) => e.slug)).toEqual(['pages', 'media'])
    const editor = applyNavLayout(groups, layout, true)
    expect(editor).toHaveLength(2)
    expect(editor[0]?.entities.find((e) => e.slug === 'posts')?.hidden).toBe(true)
  })

  it('never shows an item the permitted list does not contain (permission filter first)', () => {
    const layout = sanitizeNavLayout({ items: { Content: ['secret', 'pages'] }, groups: ['Admin only', 'Content'] })
    const view = applyNavLayout(groups, layout, true)
    expect(view.flatMap((g) => g.entities.map((e) => e.slug))).not.toContain('secret')
    expect(view.map((g) => g.label)).not.toContain('Admin only')
  })

  it('shows a newly added item at the end of its group', () => {
    const saved = sanitizeNavLayout({ items: { Content: ['media', 'posts', 'pages'] } })
    const withNew = [{ label: 'Content', entities: [...groups[0]!.entities, { slug: 'forms' }] }, groups[1]!]
    expect(applyNavLayout(withNew, saved, false)[0]?.entities.map((e) => e.slug)).toEqual(['media', 'posts', 'pages', 'forms'])
  })

  it('moves, toggles and round-trips through layoutFromView', () => {
    let view = applyNavLayout(groups, sanitizeNavLayout(null), true)
    view = moveGroup(view, 'Shop', 0)
    view = moveItem(view, 'Content', 'media', 0)
    view = toggleItem(view, 'orders')
    const layout = layoutFromView(view)
    expect(layout.groups).toEqual(['Shop', 'Content'])
    expect(layout.items.Content).toEqual(['media', 'pages', 'posts'])
    expect(layout.hidden).toEqual(['orders'])
    expect(applyNavLayout(groups, layout, false).map((g) => g.label)).toEqual(['Shop', 'Content'])
  })

  it('ignores moves past the ends and cleans bad input', () => {
    const view = applyNavLayout(groups, sanitizeNavLayout(null), true)
    expect(moveGroup(view, 'Content', -1).map((g) => g.label)).toEqual(['Content', 'Shop'])
    expect(sanitizeNavLayout({ groups: [1, 'A', 'A'], items: 'x', hidden: null })).toEqual({ groups: ['A'], items: {}, hidden: [] })
  })

  it('reset: an empty layout restores the default order and shows everything', () => {
    const view = applyNavLayout(groups, sanitizeNavLayout({}), false)
    expect(view.flatMap((g) => g.entities.map((e) => e.slug))).toEqual(['pages', 'posts', 'media', 'products', 'orders'])
  })
})
