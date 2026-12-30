// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 120_000 })
const d1Holder = vi.hoisted(() => ({ d1: undefined as D1Database | undefined }))
vi.mock('@/cms/db/d1Binding', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/cms/db/d1Binding')>()),
  resolveD1Binding: async () => d1Holder.d1!,
}))

import { getPlatformProxy } from 'wrangler'
import { findCustomers } from '@/features/ecommerce/server/feedExtra'
import { createEngine } from '@/localapi/engine'
import { consoleLogger } from '@/localapi/logger'
import { runInternalMigrate } from '@/migrations/runInternalMigrate'
import { addressSlug, customerFeedPath, parseCustomerKey, parseCustomerSettings } from '@/features/ecommerce/lib/feedCustomers'

describe('customer product feeds', () => {
  it('fills the customer name into the address', () => {
    expect(addressSlug('{customername}-prices', 'Zoë & Co')).toBe('zoe-co-prices')
    expect(addressSlug('prices', 'Acme')).toBe('prices-acme')
    expect(addressSlug('', '')).toBe('customer')
  })
  it('gives each customer an address that cannot be worked out from another', async () => {
    const feed = { id: 3, token: 'a'.repeat(32), channel: 'meta' as const }
    const one = await customerFeedPath(feed, 1, 'acme')
    const two = await customerFeedPath(feed, 2, 'acme')
    const key = (path: string) => parseCustomerKey(path.split('/')[3])!
    expect(one.endsWith('/acme.csv')).toBe(true)
    expect(key(one)).toMatchObject({ feedId: 3, customerId: 1 })
    expect(key(one).signature).not.toBe(key(two).signature)
    expect(await customerFeedPath(feed, 1, 'acme')).toBe(one)
    expect(parseCustomerKey('3-1-short')).toBeNull()
  })
  it('reads stored settings safely', () => {
    expect(parseCustomerSettings({ customerIds: [1, 1, -2, 'x', '4'] })).toEqual({ addressName: '{customername}', customerIds: [1, 4] })
  })
})

describe('customer search (real database)', () => {
  it('finds a customer by display name or email', async () => {
    const proxy = await getPlatformProxy<{ D1: D1Database }>({ persist: false })
    d1Holder.d1 = proxy.env.D1
    await runInternalMigrate(proxy.env.D1, consoleLogger, { provisionAll: true })
    const engine = createEngine()
    await engine.create({ collection: 'users', data: { email: 'buyer@example.com', password: 'Test-password-123!', displayName: 'Acme Trade' } as never, overrideAccess: true })
    for (const q of ['acme', 'buyer@']) {
      const found = await findCustomers(engine, { or: [{ displayName: { like: q } }, { email: { like: q } }] }, 10)
      expect(found.map((c) => c.name)).toEqual(['Acme Trade'])
    }
    await proxy.dispose()
  })
})
