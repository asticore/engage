import { describe, expect, it } from 'vitest'

import { blockContextFor, contextStock, postBlockContext, previewTextFor, productBlockContext, sampleCollectionFor } from '@/lib/blockContextFrom'

describe('template preview-as mapping', () => {
  it('maps kinds to collections', () => {
    expect(sampleCollectionFor('single-post')).toBe('posts')
    expect(sampleCollectionFor('single-product')).toBe('products')
    expect(sampleCollectionFor('single-event')).toBe('events')
    expect(sampleCollectionFor('header')).toBeNull()
  })

  it('builds post and product contexts like the live routes', () => {
    const post = postBlockContext({ title: 'Hello', publishedDate: '2026-01-02', excerpt: 'Ex', author: { name: 'Ann' }, featuredImage: { url: '/a.jpg', alt: 'A' }, categories: [{ name: 'News' }, {}] }, '/blog/hello')
    expect(post.post).toMatchObject({ title: 'Hello', author: 'Ann', categories: ['News'], featuredImage: { url: '/a.jpg', alt: 'A' } })
    expect(post.path).toBe('/blog/hello')
    const prod = productBlockContext({ id: 3, title: 'Mug', priceInAUD: 29.99 }, '/shop/mug')
    expect(prod.product).toMatchObject({ id: 3, title: 'Mug', price: 29.99 })
    expect(blockContextFor('events', { title: 'Gig', slug: 'gig' })).toMatchObject({ page: { title: 'Gig' }, event: { title: 'Gig' }, path: '/events/gig' })
  })

  it('takes stock from the stock fields, never the legacy inventory column', () => {
    // Legacy inventory 0 with a managed quantity of 5 is in stock.
    expect(contextStock({ manageStock: true, stockQty: 5, inventory: 0 })).toEqual({ inventory: 5, backorders: undefined })
    expect(productBlockContext({ id: 1, title: 'Mug', manageStock: true, stockQty: 5, inventory: 0 }, '/shop/mug').product).toMatchObject({ inventory: 5 })
    expect(contextStock({ manageStock: true, stockQty: 2.9, backorders: 'yes' })).toEqual({ inventory: 2, backorders: 'yes' })
    expect(contextStock({ manageStock: true, stockQty: null })).toEqual({ inventory: 0, backorders: undefined })
    expect(contextStock({ manageStock: true, stockQty: 0, backorders: 'notify' })).toEqual({ inventory: 0, backorders: 'notify' })
  })

  it('maps unmanaged stock status to a quantity, and leaves untracked stock undefined', () => {
    expect(contextStock({ manageStock: false, stockStatus: 'outofstock', inventory: 9 })).toEqual({ inventory: 0, backorders: 'no' })
    expect(contextStock({ manageStock: false, stockStatus: 'onbackorder' })).toEqual({ inventory: 0, backorders: 'yes' })
    expect(contextStock({ manageStock: false, stockStatus: 'instock', inventory: 0 })).toEqual({ inventory: undefined, backorders: undefined })
    expect(contextStock({})).toEqual({ inventory: undefined, backorders: undefined })
  })

  it('ignores the managed quantity of a variable product', () => {
    expect(contextStock({ productType: 'variable', manageStock: true, stockQty: 4, backorders: 'yes' })).toEqual({ inventory: undefined, backorders: undefined })
  })

  it('renders sample text for widgets, null without data', () => {
    const ctx = postBlockContext({ title: 'Hello', excerpt: 'Ex', author: { name: 'Ann' } }, '/blog/hello')
    expect(previewTextFor('post-title', {}, ctx)).toBe('Hello')
    expect(previewTextFor('post-excerpt', {}, ctx)).toBe('Ex')
    expect(previewTextFor('post-meta', {}, ctx)).toContain('Ann')
    expect(previewTextFor('auto-breadcrumbs', {}, ctx)).toBe('Home / Blog / Hello')
    expect(previewTextFor('product-price', {}, productBlockContext({ title: 'Mug', priceInAUD: 29.99 }, '/shop/mug'))).toContain('29.99')
    expect(previewTextFor('post-title', {}, null)).toBeNull()
    expect(previewTextFor('content-slot', {}, ctx)).toBeNull()
    expect(previewTextFor('post-excerpt', {}, {})).toBeNull()
  })

  it('a product on pre-order is not shown as out of stock, unless the shop has pre-orders off', () => {
    const product = { manageStock: true, stockQty: 0, preorder: true }
    expect(contextStock(product).inventory).toBeUndefined()
    expect(contextStock(product, { preorders: false }).inventory).toBe(0)
  })
})
