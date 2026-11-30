import { describe, expect, it } from 'vitest'

import { catalogueFields } from '@/features/ecommerce/collections/productFields'
import { splitProductTabs } from '@/admin/views/ProductTabs'

describe('product editor tabs', () => {
  const tabs = splitProductTabs(catalogueFields)

  it('puts pricing, stock, shipping and packaging cards on their own tabs', () => {
    const names = (tab: keyof typeof tabs) => tabs[tab].map((f) => ('label' in f ? f.label : ('name' in f ? f.name : '')))
    expect(names('pricing')).toContain('Pricing')
    expect(names('inventory')).toContain('Stock')
    expect(names('shipping')).toContain('Shipping and tax')
    expect(names('packaging')).toContain('Packaging (cartons and pallets)')
  })

  it('keeps every field on exactly one tab', () => {
    const total = Object.values(tabs).reduce((n, list) => n + list.length, 0)
    expect(total).toBe(catalogueFields.length)
  })
})
