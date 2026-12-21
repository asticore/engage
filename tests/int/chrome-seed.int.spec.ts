import { describe, expect, it } from 'vitest'

import { footerBlocks, headerBlocks, legacyRows, menusFromLegacy } from '@/features/siteTemplates/chromeSeed'

const source = {
  header: {
    showLogo: true,
    sticky: true,
    showCart: true,
    mobileLayout: 'slide-in',
    announcementBar: { enabled: true, text: 'Sale on', linkUrl: '/sale', dismissible: true },
    menu: [{ label: 'About', linkType: 'page', page: { id: 4 }, children: [{ label: 'Team', linkType: 'custom', customUrl: '/team' }] }, { label: 'Shop', linkType: 'custom', customUrl: '/shop' }, { label: '', linkType: 'custom' }],
    socials: { show: true, links: [{ platform: 'Instagram', url: 'https://instagram.com/x' }] },
  },
  footer: {
    showLogo: true,
    bottomText: 'Thanks',
    showBuiltWith: true,
    copyrightText: '',
    contact: { email: 'a@b.c', phone: '', address: '1 Road' },
    columns: [{ title: 'Help', links: [{ label: 'FAQ', linkType: 'custom', customUrl: '/faq' }] }, { title: 'Empty', links: [] }],
    socials: { show: false },
  },
  features: { accounts: true, ecommerce: true },
}
const types = (nodes: unknown): string[] => JSON.stringify(nodes).match(/"elementType":"[a-z-]+"/g)?.map((m) => m.slice(15, -1)) ?? []

describe('header and footer conversion', () => {
  it('turns the old menu into a named main menu with the account link', () => {
    const menus = menusFromLegacy(source)
    expect(menus[0]).toMatchObject({ id: 'main-menu', name: 'Main menu' })
    expect(menus[0].items.map((i) => i.label)).toEqual(['About', 'Shop', 'Account'])
    expect(menus[0].items[0]).toMatchObject({ linkType: 'page', page: 4 })
    expect(menus[0].items[0].children?.[0].label).toBe('Team')
    expect(menus.map((m) => m.id)).toEqual(['main-menu', 'footer-1'])
  })
  it('a fresh site gets the old default links', () => {
    expect(menusFromLegacy({ header: {}, footer: {}, features: {} })[0].items.map((i) => i.label)).toEqual(['About'])
    expect(menusFromLegacy({ header: {}, footer: {}, features: { ecommerce: true, events: true } })[0].items.map((i) => i.label)).toEqual(['Shop', 'Events', 'About'])
  })
  it('legacyRows drops unnamed rows', () => {
    expect(legacyRows([{ label: '' }, { label: 'x', linkType: 'custom', customUrl: '/x' }])).toHaveLength(1)
  })
  it('builds a header with announcement, logo, menu, socials, cart and behaviour', () => {
    const t = types(headerBlocks(source))
    expect(t).toEqual(expect.arrayContaining(['announcement-bar', 'site-logo', 'header-behavior', 'nav-menu', 'social-icons', 'cart-link']))
  })
  it('skips the announcement and cart when they are off', () => {
    const t = types(headerBlocks({ ...source, header: { ...source.header, announcementBar: { enabled: false }, showCart: false }, features: {} }))
    expect(t).not.toContain('announcement-bar')
    expect(t).not.toContain('cart-link')
  })
  it('builds a footer with link columns, contact, copyright and credit', () => {
    const t = types(footerBlocks(source, ['main-menu', 'footer-1']))
    expect(t).toEqual(expect.arrayContaining(['site-logo', 'nav-menu', 'site-copyright', 'built-with', 'text-editor']))
    expect(t.filter((x) => x === 'nav-menu')).toHaveLength(1)
  })
})
