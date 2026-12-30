import { describe, expect, it } from 'vitest'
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
