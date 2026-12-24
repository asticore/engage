// @vitest-environment node
/**
 * Pure checks for src/admin/adminArea.ts: which colour area an admin path, slug or sidebar entry belongs to.
 */
import { describe, expect, it } from 'vitest'

import { areaForPath, areaForSlug } from '@/admin/adminArea'
import { NAV_STRUCTURE } from '@/components/admin/nav/navStructure'

/** Entities that are intentionally outside the Settings-area mapping (they belong to no admin area). */
const SYSTEM_EXCEPTIONS = new Set(['demos', 'franchising'])

describe('areaForPath (default /admin root)', () => {
  const cases: Array<[string, string]> = [
    ['/admin', 'home'],
    ['/admin/shop/orders', 'shop'],
    ['/admin/content/pages', 'create'],
    ['/admin/content/redirects', 'grow'],
    ['/admin/users/users', 'people'],
    ['/admin/settings/automations', 'automate'],
    ['/admin/settings/site', 'system'],
    ['/admin/globals/header', 'system'],
  ]
  for (const [path, area] of cases) {
    it(`${path} is ${area}`, () => {
      expect(areaForPath(path)).toBe(area)
    })
  }
})

describe('areaForPath (custom admin root)', () => {
  it("'/my-office/shop/orders' with root '/my-office' is shop", () => {
    expect(areaForPath('/my-office/shop/orders', '/my-office')).toBe('shop')
  })
})

describe('areaForSlug', () => {
  const cases: Array<[string, string]> = [
    ['orders', 'shop'],
    ['pages', 'create'],
    ['seo', 'grow'],
    ['settings-automations', 'automate'],
    ['taskboard', 'home'],
  ]
  for (const [slug, area] of cases) {
    it(`${slug} is ${area}`, () => {
      expect(areaForSlug(slug)).toBe(area)
    })
  }
})

describe('every visible NAV_STRUCTURE entity outside Settings has an area other than system', () => {
  const entities = NAV_STRUCTURE.filter((group) => group.label !== 'Settings').flatMap((group) =>
    group.entities.filter((entity) => !entity.hidden),
  )

  it('the nav has visible entities to check', () => {
    expect(entities.length).toBeGreaterThan(0)
  })

  for (const entity of entities.filter((entity) => !SYSTEM_EXCEPTIONS.has(entity.slug))) {
    it(`${entity.slug} (${entity.type}) is not system`, () => {
      expect(areaForSlug(entity.slug)).not.toBe('system')
    })
  }
})
