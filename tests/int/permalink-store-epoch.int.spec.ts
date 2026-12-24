// @vitest-environment node
// The saved blog and shop addresses are cached per isolate for a minute, and tied to the page cache version: a new
// epoch drops the copy at once, so a page is never rendered with an old address under a new cache version.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ blog: 'blog', shop: 'shop' }))

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: async () => ({
    env: {
      D1: {
        prepare: (sql: string) => ({
          all: async () => {
            return { results: [sql.includes('shop_base') ? { shop_base: state.shop } : { blog_base: state.blog }] }
          },
        }),
      },
    },
  }),
}))

import { invalidateBlogBaseCache, readBlogBase, readShopBase } from '@/features/seo/permalinkStore'
import { publishEpoch } from '@/features/speed/epochState'

beforeEach(() => {
  state.blog = 'blog'
  state.shop = 'shop'
  invalidateBlogBaseCache()
  publishEpoch(1)
})

describe('permalink address cache and the page cache epoch', () => {
  it('keeps the saved shop address for a minute while the epoch is unchanged', async () => {
    expect(await readShopBase()).toBe('shop')
    state.shop = 'store'
    expect(await readShopBase()).toBe('shop')
  })

  it('re-reads the shop address at once when a new epoch is published', async () => {
    expect(await readShopBase()).toBe('shop')
    state.shop = 'store'
    publishEpoch(2)
    expect(await readShopBase()).toBe('store')
  })

  it('re-reads the blog address at once when a new epoch is published', async () => {
    expect(await readBlogBase()).toBe('blog')
    state.blog = 'news'
    expect(await readBlogBase()).toBe('blog')
    publishEpoch(2)
    expect(await readBlogBase()).toBe('news')
  })

  it('refreshes both values together with a new epoch', async () => {
    expect(await readShopBase()).toBe('shop')
    state.blog = 'news'
    state.shop = 'store'
    publishEpoch(3)
    expect(await readShopBase()).toBe('store')
    expect(await readBlogBase()).toBe('news')
  })
})
