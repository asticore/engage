import { afterEach, describe, expect, it } from 'vitest'

import { hasInternalRouteKey, internalRoutesDisabled } from '@/utilities/internalRouteGuard'

const request = (key?: string): Request => new Request('https://example.com/api/internal-migrate', { method: 'POST', headers: key ? { 'x-seed-key': key } : {} })

describe('internal route guard', () => {
  const original = process.env.INTERNAL_ROUTE_KEY
  afterEach(() => {
    if (original === undefined) delete process.env.INTERNAL_ROUTE_KEY
    else process.env.INTERNAL_ROUTE_KEY = original
  })

  it('refuses everything, including the retired default, when no key is set', () => {
    delete process.env.INTERNAL_ROUTE_KEY
    expect(internalRoutesDisabled()).toBe(true)
    expect(hasInternalRouteKey(request('gracengatsby-seed'))).toBe(false)
    expect(hasInternalRouteKey(request(''))).toBe(false)
    expect(hasInternalRouteKey(request())).toBe(false)
  })

  it('accepts only the configured key', () => {
    process.env.INTERNAL_ROUTE_KEY = 'a-long-random-key'
    expect(hasInternalRouteKey(request('a-long-random-key'))).toBe(true)
    expect(hasInternalRouteKey(request('a-long-random-kez'))).toBe(false)
    expect(hasInternalRouteKey(request('gracengatsby-seed'))).toBe(false)
  })
})
