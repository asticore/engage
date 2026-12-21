import { describe, it, expect } from 'vitest'
import { NAV_STRUCTURE } from '@/components/admin/nav/navStructure'
import { resolveEntityGroups } from '@/components/admin/shared/resolveEntities'

const engine = {
  config: {
    routes: { admin: '/admin' },
    collections: [{ slug: 'redirects', labels: { plural: 'Redirects', singular: 'Redirect' } }],
    globals: [] as never[],
  },
} as never

const baseArgs = {
  engine,
  flags: { seo: true, ads: true } as never,
  i18n: { language: 'en', t: (key: never) => key },
  visibleEntities: { collections: ['redirects'], globals: [] as string[] },
  permissions: { collections: { redirects: { read: true, create: true, update: true, delete: true } }, globals: {} },
}

describe('SEO and Monetize in the Content menu', () => {
  it('has no SEO or Ads group of its own', () => {
    const labels = NAV_STRUCTURE.map((g) => g.label)
    expect(labels).not.toContain('SEO')
    expect(labels).not.toContain('Ads')
  })

  it('lists one SEO screen and Monetize inside Content, each once', () => {
    const content = NAV_STRUCTURE.find((g) => g.label === 'Content')
    expect(content?.entities.find((e) => e.slug === 'seo')).toEqual({ slug: 'seo', type: 'view', href: '/seo', label: 'SEO' })
    expect(content?.entities.find((e) => e.slug === 'monetize')).toEqual({ slug: 'monetize', type: 'view', href: '/monetize', label: 'Monetize' })
    const all = NAV_STRUCTURE.flatMap((g) => g.entities.map((e) => e.slug))
    for (const slug of ['seo', 'monetize']) expect(all.filter((s) => s === slug)).toHaveLength(1)
    for (const slug of ['seo-audit', 'google-dashboard', 'seo-settings']) expect(all).not.toContain(slug)
  })

  it('keeps redirects and the ad collections in Content, hidden from the sidebar', () => {
    const content = NAV_STRUCTURE.find((g) => g.label === 'Content')
    for (const slug of ['redirects', 'ad-units', 'ad-placements']) {
      expect(content?.entities.find((e) => e.slug === slug)).toMatchObject({ type: 'collections', hidden: true })
    }
  })

  it('shows SEO and Monetize to an admin', () => {
    const content = resolveEntityGroups({ ...baseArgs, isAdmin: true, can: () => true }).find((g) => g.label === 'Content')
    const slugs = content?.entities.map((e) => e.slug)
    expect(slugs).toContain('seo')
    expect(slugs).toContain('monetize')
    expect(content?.entities.find((e) => e.slug === 'seo')?.href).toBe('/admin/seo')
  })

  it('hides SEO from a user without SEO-editing permission', () => {
    const content = resolveEntityGroups({ ...baseArgs, isAdmin: false, can: () => false }).find((g) => g.label === 'Content')
    expect(content?.entities.map((e) => e.slug)).not.toContain('seo')
  })

  it('shows SEO to a user with SEO-editing permission', () => {
    const content = resolveEntityGroups({
      ...baseArgs,
      isAdmin: false,
      can: (resource, action) => resource === 'content.editSeo' && action === 'update',
    }).find((g) => g.label === 'Content')
    expect(content?.entities.map((e) => e.slug)).toContain('seo')
  })
})
