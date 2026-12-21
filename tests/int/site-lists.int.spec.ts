import { describe, expect, it } from 'vitest'

import { safeUrl, sanitizeLogos, sanitizeMenus } from '@/features/siteLists/sanitize'

describe('named menus', () => {
  it('keeps two levels, drops empty labels and unsafe addresses', () => {
    const menus = sanitizeMenus({
      menus: [
        {
          name: 'Footer',
          items: [
            { label: 'Shop', linkType: 'custom', customUrl: '/shop', children: [{ label: 'Sale', linkType: 'custom', customUrl: 'javascript:alert(1)', children: [{ label: 'deep', linkType: 'custom' }] }] },
            { label: '', linkType: 'custom', customUrl: '/x' },
            { label: 'About', linkType: 'page', page: 7 },
          ],
        },
        { name: 'Footer', items: [] },
      ],
    })
    expect(menus.map((m) => m.id)).toEqual(['footer', 'footer-2'])
    const items = menus[0].items
    expect(items.map((i) => i.label)).toEqual(['Shop', 'About'])
    expect(items[0].children?.[0]).toEqual({ label: 'Sale', linkType: 'custom', customUrl: '' })
    expect(items[0].children?.[0].children).toBeUndefined()
    expect(items[1]).toMatchObject({ linkType: 'page', page: 7 })
  })

  it('treats a page link without a page as a custom link, and junk as nothing', () => {
    expect(sanitizeMenus({ menus: [{ name: 'A', items: [{ label: 'x', linkType: 'page' }] }] })[0].items[0].linkType).toBe('custom')
    expect(sanitizeMenus('nope')).toEqual([])
  })
})

describe('extra logos', () => {
  it('accepts site paths and https only', () => {
    const logos = sanitizeLogos({ logos: [{ name: 'Dark', url: '/media/dark.svg' }, { name: 'Bad', url: 'javascript:1' }, { name: 'Mail', url: 'mailto:a@b.c' }, { name: 'Web', url: 'https://x.test/l.png', width: 100, height: 20 }] })
    expect(logos.map((l) => l.name)).toEqual(['Dark', 'Web'])
    expect(logos[1]).toMatchObject({ width: 100, height: 20 })
  })
  it('safeUrl', () => {
    expect(safeUrl('//evil.test')).toBe('')
    expect(safeUrl('#top')).toBe('#top')
  })
})

describe('anchor links and icons', () => {
  it('keeps a valid anchor (with or without a page) and drops a bad one', () => {
    const [menu] = sanitizeMenus({
      menus: [
        {
          name: 'A',
          items: [
            { label: 'Pricing', linkType: 'anchor', anchor: '#pricing' },
            { label: 'Team', linkType: 'anchor', anchor: 'team', page: 4 },
            { label: 'Bad', linkType: 'anchor', anchor: 'x y"><script>' },
          ],
        },
      ],
    })
    expect(menu.items[0]).toMatchObject({ linkType: 'anchor', anchor: 'pricing' })
    expect(menu.items[1]).toMatchObject({ linkType: 'anchor', anchor: 'team', page: 4 })
    expect(menu.items[2].linkType).toBe('custom')
  })
  it('keeps only a plain icon name', () => {
    const [menu] = sanitizeMenus({ menus: [{ name: 'I', items: [{ label: 'Home', linkType: 'custom', customUrl: '/', icon: 'home' }, { label: 'Evil', linkType: 'custom', customUrl: '/', icon: '"><img>' }] }] })
    expect(menu.items[0].icon).toBe('home')
    expect(menu.items[1].icon).toBeUndefined()
  })
})
