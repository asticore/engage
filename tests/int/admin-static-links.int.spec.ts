import { describe, expect, it } from 'vitest'

import { staticScreenHref } from '@/admin/adminRoute/staticScreens'

describe('staticScreenHref', () => {
  it('points the six static screens at their static files', () => {
    expect(staticScreenHref('/cache-tools')).toBe('/admin-static/cache-tools')
    expect(staticScreenHref('/find-replace')).toBe('/admin-static/find-replace')
    expect(staticScreenHref('/categories')).toBe('/admin-static/categories')
    expect(staticScreenHref('/email-testing')).toBe('/admin-static/email-testing')
    expect(staticScreenHref('/site-health')).toBe('/admin-static/site-health')
    expect(staticScreenHref('/seo-audit')).toBe('/admin-static/seo-audit')
  })

  it('keeps the server screen for other paths', () => {
    expect(staticScreenHref('/content/pages')).toBeNull()
    expect(staticScreenHref(undefined)).toBeNull()
  })
})
