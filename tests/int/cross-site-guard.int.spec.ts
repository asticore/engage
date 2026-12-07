import { describe, expect, it } from 'vitest'

import { isCrossSiteAdminWrite } from '@/features/security/crossSiteGuard'

const headers = (init: Record<string, string>) => new Headers(init)
const URL_ADMIN = 'https://example.com/api/admin-cache-clear'

describe('cross-site admin write guard', () => {
  it('refuses a write a browser marks cross-site', () => {
    expect(isCrossSiteAdminWrite('POST', URL_ADMIN, headers({ 'sec-fetch-site': 'cross-site' }))).toBe(true)
  })
  it('refuses a write whose Origin is another site', () => {
    expect(isCrossSiteAdminWrite('DELETE', URL_ADMIN, headers({ origin: 'https://evil.example' }))).toBe(true)
  })
  it('lets same-origin browser writes through', () => {
    expect(isCrossSiteAdminWrite('POST', URL_ADMIN, headers({ 'sec-fetch-site': 'same-origin', origin: 'https://example.com' }))).toBe(false)
  })
  it('lets a script with no browser headers through', () => {
    expect(isCrossSiteAdminWrite('POST', URL_ADMIN, headers({}))).toBe(false)
  })
  it('ignores reads and routes outside the admin API', () => {
    expect(isCrossSiteAdminWrite('GET', URL_ADMIN, headers({ 'sec-fetch-site': 'cross-site' }))).toBe(false)
    expect(isCrossSiteAdminWrite('POST', 'https://example.com/api/forms/submit', headers({ 'sec-fetch-site': 'cross-site' }))).toBe(false)
  })
})
