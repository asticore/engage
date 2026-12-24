import { describe, expect, it } from 'vitest'
import { withSubheads, type ResolvedNavEntity } from '@/components/admin/nav/AdminNavClient'
import { HIDDEN_FROM_NAV, NAV_STRUCTURE } from '@/components/admin/nav/navStructure'
import { adminCollectionPath } from '@/admin/adminPaths'
import { applyNavLayout } from '@/features/adminNav/navLayout'

const e = (slug: string, section?: string): ResolvedNavEntity => ({ slug, label: slug, href: `/${slug}`, id: slug, section })

describe('sidebar sub-headings', () => {
  it('heads each run once, even when a custom order splits it', () => {
    const out = withSubheads([e('orders', 'nav.sub.orders'), e('carts', 'nav.sub.orders'), e('products', 'nav.sub.catalogue'), e('refunds', 'nav.sub.orders'), e('plain')])
    expect(out.map((row) => row.subhead ?? null)).toEqual(['nav.sub.orders', null, 'nav.sub.catalogue', null, null])
  })

  it('groups every Shop item under a sub-heading and keeps shop URLs', () => {
    const shop = NAV_STRUCTURE.find((group) => group.label === 'Shop')!
    expect(shop.entities.every((entity) => entity.hidden || entity.section)).toBe(true)
    expect(adminCollectionPath('orders')).toBe('/admin/shop/orders')
    expect(adminCollectionPath('shipping-classes')).toBe('/admin/shop/shipping-classes')
  })

  it('lists media tools under Content and hides settings globals that live in Settings tabs', () => {
    const content = NAV_STRUCTURE.find((group) => group.label === 'Content')!
    expect(content.entities.map((entity) => entity.slug)).toEqual(expect.arrayContaining(['media', 'media-tags', 'asset-manager', 'media-search']))
    for (const slug of ['email-brand', 'template-libraries', 'theming', 'tracking-connections']) expect(HIDDEN_FROM_NAV.has(slug)).toBe(true)
  })

  it('keeps sub-heading runs together when an older saved order mixes them', () => {
    const shop = { label: 'Shop', entities: [e('orders', 'nav.sub.orders'), e('carts', 'nav.sub.orders'), e('products', 'nav.sub.catalogue'), e('reviews', 'nav.sub.catalogue'), e('zones', 'nav.sub.shipping')] }
    const layout = { groups: [] as string[], hidden: [] as string[], items: { Shop: ['products', 'zones', 'reviews', 'carts', 'orders'] } }
    const [group] = applyNavLayout([shop], layout, false)
    expect(group!.entities.map((entity) => entity.slug)).toEqual(['carts', 'orders', 'products', 'reviews', 'zones'])
  })
})
