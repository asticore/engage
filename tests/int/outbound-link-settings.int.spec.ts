import { describe, expect, it } from 'vitest'

import { DEFAULT_OUTBOUND_LINKS, MAX_DISCLOSURE, normaliseOutboundLinks, resolveOutbound } from '@/features/ecommerce/outboundShared'

describe('outbound link settings (Task 43, 26d leftovers)', () => {
  it('defaults to cloaking on with no overrides', () => {
    expect(normaliseOutboundLinks(undefined)).toEqual(DEFAULT_OUTBOUND_LINKS)
    expect(normaliseOutboundLinks('junk')).toEqual(DEFAULT_OUTBOUND_LINKS)
    expect(resolveOutbound(DEFAULT_OUTBOUND_LINKS, 5)).toEqual({ cloak: true, disclosure: null })
  })

  it('turns cloaking off only for an explicit false', () => {
    expect(normaliseOutboundLinks({ cloak: false }).cloak).toBe(false)
    expect(normaliseOutboundLinks({ cloak: 'no' }).cloak).toBe(true)
  })

  it('lets a product override the shop switch and the disclosure line', () => {
    const links = normaliseOutboundLinks({ cloak: true, products: { '7': { cloak: false, disclosure: ' Paid link. ' } } })
    expect(resolveOutbound(links, 7)).toEqual({ cloak: false, disclosure: 'Paid link.' })
    expect(resolveOutbound(links, 8)).toEqual({ cloak: true, disclosure: null })
    expect(resolveOutbound({ ...links, cloak: false }, 8).cloak).toBe(false)
  })

  it('drops empty entries, bad ids and over-long text is cut', () => {
    const links = normaliseOutboundLinks({ products: { '1': {}, '2': { disclosure: '   ' }, abc: { cloak: false }, '3': { disclosure: 'x'.repeat(MAX_DISCLOSURE + 50) } } })
    expect(Object.keys(links.products)).toEqual(['3'])
    expect(links.products['3'].disclosure).toHaveLength(MAX_DISCLOSURE)
  })
})
