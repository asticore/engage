import { describe, expect, it } from 'vitest'

import { staticScreenHref } from '@/admin/adminRoute/staticScreens'

describe('staticScreenHref', () => {
  it('points the five static screens at their static files in English', () => {
    expect(staticScreenHref('/cache-tools', 'en')).toBe('/admin-static/cache-tools')
    expect(staticScreenHref('/find-replace', 'en')).toBe('/admin-static/find-replace')
    expect(staticScreenHref('/categories', 'en')).toBe('/admin-static/categories')
    expect(staticScreenHref('/email-testing', 'en')).toBe('/admin-static/email-testing')
    expect(staticScreenHref('/site-health', 'en')).toBe('/admin-static/site-health')
  })

  it('keeps the server screen for other languages and other paths', () => {
    expect(staticScreenHref('/site-health', 'fr')).toBeNull()
    expect(staticScreenHref('/content/pages', 'en')).toBeNull()
    expect(staticScreenHref(undefined, 'en')).toBeNull()
  })
})
