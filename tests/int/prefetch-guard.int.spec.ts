// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { isDroppablePrefetch, prefetchSkippedResponse } from '@/features/speed/prefetchGuard'

const h = (o: Record<string, string>) => new Headers(o)

describe('isDroppablePrefetch', () => {
  it('drops a public link prefetch', () => {
    expect(isDroppablePrefetch('GET', '/about', h({ 'next-router-prefetch': '1', rsc: '1' }))).toBe(true)
  })
  it('keeps admin and api prefetches', () => {
    expect(isDroppablePrefetch('GET', '/admin/pages', h({ 'next-router-prefetch': '1' }))).toBe(false)
    expect(isDroppablePrefetch('GET', '/api/x', h({ 'next-router-prefetch': '1' }))).toBe(false)
  })
  it('keeps a normal navigation, an RSC click fetch and non-GET', () => {
    expect(isDroppablePrefetch('GET', '/about', h({}))).toBe(false)
    expect(isDroppablePrefetch('GET', '/about', h({ rsc: '1' }))).toBe(false)
    expect(isDroppablePrefetch('POST', '/about', h({ 'next-router-prefetch': '1' }))).toBe(false)
  })
  it('answers 204 with no body', async () => {
    const res = prefetchSkippedResponse()
    expect(res.status).toBe(204)
    expect(await res.text()).toBe('')
  })
})
