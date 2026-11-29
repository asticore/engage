import { describe, expect, it } from 'vitest'

import { globalSourceId, globalTextFields, overlayGlobal, setAtPath } from '@/features/multilingual/globalText'

const header = {
  menu: [
    { label: 'Shop', children: [{ label: 'Sale' }, { label: '' }] },
    { label: 'About' },
  ],
  announcementBar: { enabled: true, text: 'Free shipping' },
}

describe('site-wide text translations', () => {
  it('lists every text value with its position', () => {
    const fields = globalTextFields('header', header)
    expect(fields.map((f) => f.path)).toEqual(['menu.0.label', 'menu.1.label', 'menu.0.children.0.label', 'announcementBar.text'])
    expect(fields[0]?.label).toBe('Menu item 1')
    expect(globalTextFields('nope', header)).toEqual([])
  })

  it('sets text through arrays without touching the source', () => {
    const next = setAtPath(header, 'menu.0.children.0.label', 'Soldes')
    expect(next.menu[0]?.children?.[0]?.label).toBe('Soldes')
    expect(header.menu[0]?.children?.[0]?.label).toBe('Sale')
    expect(Array.isArray(next.menu)).toBe(true)
  })

  it('overlays published translations and keeps the original otherwise', () => {
    const lookup = (sourceId: string, path: string, text: string) =>
      sourceId === globalSourceId('header') && path === 'menu.0.label' && text === 'Shop' ? 'Boutique' : null
    const out = overlayGlobal(header, 'header', lookup)
    expect(out.menu[0]?.label).toBe('Boutique')
    expect(out.menu[1]?.label).toBe('About')
    expect(out.announcementBar.text).toBe('Free shipping')
  })

  it('reads site name, tagline and the footer columns', () => {
    expect(globalTextFields('site-settings', { siteName: 'Rose', tagline: 'Hi' }).map((f) => f.path)).toEqual(['siteName', 'tagline'])
    const footer = { columns: [{ title: 'Help', links: [{ label: 'FAQ' }] }], copyrightText: '(c) Rose' }
    expect(globalTextFields('footer', footer).map((f) => f.path)).toEqual(['columns.0.title', 'columns.0.links.0.label', 'copyrightText'])
  })
})
