import { describe, it, expect, beforeEach } from 'vitest'
import { SETTINGS_PAGES, LEGACY_SETTINGS_PATHS, pageSections } from '@/admin/settingsPages'
import { CUSTOM_ADMIN_VIEWS } from '@/admin/adminViewRegistry'

describe('Settings Pages Configuration', () => {
  describe('SETTINGS_PAGES structure', () => {
    it('exports exactly 7 pages', () => {
      expect(SETTINGS_PAGES).toHaveLength(7)
    })

    it('has unique keys for each page', () => {
      const keys = SETTINGS_PAGES.map((p) => p.key)
      const uniqueKeys = new Set(keys)
      expect(uniqueKeys.size).toBe(keys.length)
    })

    it('has unique paths for each page', () => {
      const paths = SETTINGS_PAGES.map((p) => p.path)
      const uniquePaths = new Set(paths)
      expect(uniquePaths.size).toBe(paths.length)
    })

    it('all paths start with /settings/', () => {
      SETTINGS_PAGES.forEach((page) => {
        expect(page.path).toMatch(/^\/settings\//)
      })
    })

    it('all pages have title and description', () => {
      SETTINGS_PAGES.forEach((page) => {
        expect(page.title).toBeTruthy()
        expect(page.description).toBeTruthy()
      })
    })
  })

  describe('Page structure', () => {
    const keys = (key: string) => SETTINGS_PAGES.find((p) => p.key === key)!.tabs.map((t) => t.key)
    const sectionsOf = (key: string) => pageSections(SETTINGS_PAGES.find((p) => p.key === key)!)
    const linkLabels = (key: string) => sectionsOf(key).filter((s) => s.kind === 'link').map((s) => (s as { label: string }).label)

    it('has the seven pages in order', () => {
      expect(SETTINGS_PAGES.map((p) => p.key)).toEqual(['site', 'design', 'content-commerce', 'marketing', 'security', 'automations', 'system'])
    })

    it('every page has tabs with unique keys, a label and a description', () => {
      for (const page of SETTINGS_PAGES) {
        expect(page.tabs.length).toBeGreaterThan(0)
        expect(new Set(page.tabs.map((t) => t.key)).size).toBe(page.tabs.length)
        for (const tab of page.tabs) {
          expect(tab.label).toBeTruthy()
          expect(tab.description).toBeTruthy()
          expect(tab.sections.length).toBeGreaterThan(0)
        }
      }
    })

    it('Site page tabs and sections', () => {
      expect(keys('site')).toEqual(['identity', 'pages-urls', 'languages', 'features', 'speed'])
      expect(sectionsOf('site')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'site-settings' }))
      expect(sectionsOf('site')).toContainEqual({ kind: 'global', slug: 'domain-settings' })
      expect(sectionsOf('site')).toContainEqual({ kind: 'global', slug: 'language-settings' })
      expect(linkLabels('site')).toEqual(expect.arrayContaining(['Redirects']))
      expect(linkLabels('site')).not.toContain('Translations')
    })

    it('Design page holds the theme, cookie banner and design locks', () => {
      expect(keys('design')).toEqual(['theme', 'portal', 'cookie-banner', 'effects', 'design-locks'])
      expect(sectionsOf('marketing')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'email-brand' }))
    })

    it('Content and commerce page tabs and sections', () => {
      expect(keys('content-commerce')).toEqual(['content', 'shop', 'pricing', 'translations', 'members'])
      for (const slug of ['blog-settings', 'faq-settings', 'form-settings', 'media-settings', 'shop-settings', 'payment-settings', 'shipping-settings', 'shop-extra-settings', 'member-settings']) {
        expect(sectionsOf('content-commerce')).toContainEqual(expect.objectContaining({ kind: 'global', slug }))
      }
    })

    it('Marketing page tabs, sections and links', () => {
      expect(keys('marketing')).toEqual(['seo', 'tracking', 'email-designer', 'delivery', 'suppressions', 'log'])
      for (const slug of ['seo-settings', 'email-settings', 'email-templates', 'email-schedule']) {
        expect(sectionsOf('marketing')).toContainEqual(expect.objectContaining({ kind: 'global', slug }))
      }
      const hrefs = sectionsOf('marketing').filter((s) => s.kind === 'link').map((s) => (s as { href: string }).href)
      expect(hrefs).toContain('/settings/system#integrations/integrations-communications')
      expect(hrefs).toContain('/email-testing')
      expect(hrefs).toContain('/other/email-log')
      expect(SETTINGS_PAGES.find((p) => p.key === 'marketing')!.tabs.find((t) => t.key === 'tracking')?.topCard).toBe('tracking-tags')
    })

    it('Security page tabs and sections', () => {
      expect(keys('security')).toEqual(['sign-in', 'people-roles', 'protection', 'privacy', 'activity-log', 'security-audit', 'audit-log'])
      expect(sectionsOf('security')).toContainEqual({ kind: 'global', slug: 'security-settings', excludeGroups: ['socialLogin', 'approval'] })
      expect(linkLabels('security')).toEqual(expect.arrayContaining(['Roles', 'IP lists', 'Activity log', 'Security audit', 'Audit log']))
    })

    it('Automations page holds the automations, the approval flows and everything else that runs by itself', () => {
      expect(keys('automations')).toEqual(['flows', 'approvals', 'more'])
      expect(linkLabels('automations')).toEqual(['Automations', 'Approval flows', 'Notifications', 'Webhooks', 'Scheduled tasks'])
      expect(sectionsOf('automations')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'security-settings', onlyGroups: ['approval'] }))
    })

    it('System page tabs and sections', () => {
      expect(keys('system')).toEqual(['integrations', 'ai-writing', 'rewards', 'advanced', 'backups', 'health'])
      expect(sectionsOf('system')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'integrations', key: 'integrations-google', onlyGroups: ['google'] }))
      expect(sectionsOf('site')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'speed-settings' }))
      expect(sectionsOf('system')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'backup-settings' }))
      expect(linkLabels('system')).toEqual(expect.arrayContaining(['Database', 'Error log', 'Site health', 'API keys', 'Webhooks', 'More sign-in providers', 'Single sign-on', 'Template libraries']))
      expect(sectionsOf('system')).toContainEqual(expect.objectContaining({ kind: 'global', slug: 'security-settings', onlyGroups: ['socialLogin'] }))
      expect(SETTINGS_PAGES.find((p) => p.key === 'site')!.tabs.find((t) => t.key === 'speed')?.topCard).toBe('pagespeed-worst')
    })

    it('no link card appears twice on the same page', () => {
      for (const page of SETTINGS_PAGES) {
        const labels = pageSections(page).filter((s) => s.kind === 'link').map((s) => (s as { label: string }).label)
        expect(new Set(labels).size, page.key).toBe(labels.length)
      }
    })
  })

  describe('Global coverage', () => {
    const oldSettingSlugs = [
      'site-settings',
      'seo-settings',
      'blog-settings',
      'faq-settings',
      'shop-settings',
      'shop-extra-settings',
      'member-settings',
      'email-settings',
      'media-settings',
      'speed-settings',
      'security-settings',
      'language-settings',
      'domain-settings',
      'payment-settings',
      'shipping-settings',
      'form-settings',
      'backup-settings',
      'integrations',
      'site-details',
      'site-pages',
      'email-templates',
      'email-schedule',
      'email-brand',
      'ad-settings',
    ]

    it('covers all old setting slugs exactly once (excluding header/footer)', () => {
      const covered = new Set<string>()
      SETTINGS_PAGES.forEach((page) => {
        pageSections(page).forEach((section) => {
          if (section.kind === 'global') {
            covered.add(section.slug)
          }
        })
      })

      const allSettingSlugs = oldSettingSlugs.sort()
      const coveredSlugs = Array.from(covered).sort()

      expect(coveredSlugs).toEqual(allSettingSlugs)
    })
  })

  describe('Admin view registry', () => {
    it('registers all 7 settings pages, plus a redirect for each old page path', () => {
      const settingsViews = CUSTOM_ADMIN_VIEWS.filter((v) => v.key.startsWith('settings-') && !v.key.startsWith('settings-legacy-'))
      expect(settingsViews).toHaveLength(7)
      expect(CUSTOM_ADMIN_VIEWS.filter((v) => v.key.startsWith('settings-legacy-'))).toHaveLength(Object.keys(LEGACY_SETTINGS_PATHS).length)
    })

    it('settings views have correct paths', () => {
      SETTINGS_PAGES.forEach((page) => {
        const view = CUSTOM_ADMIN_VIEWS.find((v) => v.key === `settings-${page.key}`)
        expect(view).toBeTruthy()
        expect(view?.path).toBe(page.path)
      })
    })

    it('settings views have correct meta', () => {
      SETTINGS_PAGES.forEach((page) => {
        const view = CUSTOM_ADMIN_VIEWS.find((v) => v.key === `settings-${page.key}`)
        expect(view).toBeTruthy()
        expect('meta' in view!).toBe(true)
        if ('meta' in view!) {
          expect((view as any).meta?.title).toBe(page.title)
          expect((view as any).meta?.description).toBe(page.description)
        }
      })
    })

    it('does not register settingsOverview view', () => {
      const settingsOverview = CUSTOM_ADMIN_VIEWS.find((v) => v.key === 'settingsOverview')
      expect(settingsOverview).toBeUndefined()
    })

    it('no longer registers a headerFooter view (header and footer are templates)', () => {
      expect(CUSTOM_ADMIN_VIEWS.find((v) => v.key === 'headerFooter')).toBeUndefined()
    })
  })
})

describe('Embedded settings screens', () => {
  it('every embed:true view link resolves to a registered admin screen', () => {
    const paths = new Set(CUSTOM_ADMIN_VIEWS.map((v) => v.path))
    for (const page of SETTINGS_PAGES) {
      for (const s of pageSections(page)) {
        if (s.kind === 'link' && s.embed && s.type === 'view') expect(paths.has(s.href), `${page.key}: ${s.href}`).toBe(true)
      }
    }
  })
})

describe('Embedded section links', () => {
  it('embedSectionKey matches the card id the settings page builds', async () => {
    const { embedSectionKey } = await import('@/admin/settingsPages')
    expect(embedSectionKey('Front-end files')).toBe('embed-front-end-files')
    expect(embedSectionKey('Content-Security-Policy builder')).toBe('embed-content-security-policy-builder')
  })
})

describe('Integrations tab split by platform', () => {
  it('shows every visible Integrations field once, each platform as its own section', async () => {
    const { Integrations } = await import('@/globals/Integrations')
    // The brand voice field moved to the AI writing tab, so both tabs together show every field once.
    const sections = SETTINGS_PAGES.find((p) => p.key === 'system')!.tabs.filter((t) => t.key === 'integrations' || t.key === 'ai-writing').flatMap((t) => t.sections)
    const parts = sections.filter((s) => s.kind === 'global' && s.slug === 'integrations') as Array<{ key?: string; onlyGroups?: string[]; onlyFields?: string[] }>
    const shown = parts.flatMap((s) => [...(s.onlyGroups ?? []), ...(s.onlyFields ?? [])])
    const expected = (Integrations.fields as Array<{ name?: string; type: string; admin?: { hidden?: boolean } }>)
      .filter((f) => f.name && !f.admin?.hidden && f.type !== 'ui')
      .map((f) => f.name as string)
    for (const name of expected) expect(shown).toContain(name)
    expect(new Set(shown).size).toBe(shown.length)
    const keys = parts.map((s) => s.key)
    expect(keys.every(Boolean)).toBe(true)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('saves only the fields of its own section', async () => {
    const { topLevelNames } = await import('@/admin/views/EditForm')
    const names = topLevelNames([
      { name: 'a', type: 'text' },
      { type: 'row', fields: [{ name: 'b', type: 'text' }] },
      { name: 'check', type: 'ui' },
      { name: 'grp', type: 'group', fields: [{ name: 'c', type: 'text' }] },
    ] as never)
    expect(names).toEqual(['a', 'b', 'grp'])
  })
})

describe('Settings globals split into one dropdown per part', () => {
  it('splits General and each group, keeps the first anchor, and skips single parts', async () => {
    const { splitGlobalParts } = await import('@/admin/settings/splitGlobal')
    const fields = [
      { name: 'title', type: 'text' },
      { name: 'seo', type: 'group', label: 'SEO', admin: { description: 'Search.' }, fields: [] as never[] },
      { name: 'hiddenOne', type: 'group', admin: { hidden: true }, fields: [] as never[] },
      { name: 'legacy', type: 'group', admin: { condition: (_: unknown, s: { legacy?: { host?: string } }) => Boolean(s?.legacy?.host) }, fields: [] as never[] },
      { name: 'shopTax', type: 'group', fields: [] as never[] },
    ]
    const parts = splitGlobalParts(fields, { slug: 'x' }, {})!
    expect(parts.map((p) => [p.key, p.title, p.first])).toEqual([
      ['x', 'General', true],
      ['x-seo', 'SEO', false],
      ['x-shopTax', 'Shop Tax', false],
    ])
    expect(parts[0].excludeGroups).toEqual(['seo', 'hiddenOne', 'legacy', 'shopTax'])
    expect(parts[1]).toMatchObject({ onlyGroups: ['seo'], description: 'Search.' })
    expect(splitGlobalParts(fields, { slug: 'x' }, { legacy: { host: 'h' } })!.map((p) => p.key)).toContain('x-legacy')
    expect(splitGlobalParts(fields, { slug: 'x', onlyGroups: ['seo'] })).toBeNull()
    expect(splitGlobalParts(fields, { slug: 'x', onlyFields: ['title'] })).toBeNull()
    expect(splitGlobalParts([{ name: 'a', type: 'text' }, { name: 'g', type: 'group', fields: [] as never[] }], { slug: 'y', excludeGroups: ['g'] })).toBeNull()
  })
})
