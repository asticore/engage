import { describe, it, expect } from 'vitest'
import { resolveActiveTab, parseSettingsHash, locateSettingsGlobal, LEGACY_SETTINGS_PATHS, SETTINGS_PAGES } from '@/admin/settingsPages'

describe('resolveActiveTab', () => {
  const slugs = ['site-settings', 'integrations', 'language-settings']

  it('defaults to the first tab when there is no hash', () => {
    expect(resolveActiveTab('', slugs)).toBe('site-settings')
  })

  it('selects the tab named by the hash, with or without #', () => {
    expect(resolveActiveTab('#integrations', slugs)).toBe('integrations')
    expect(resolveActiveTab('language-settings', slugs)).toBe('language-settings')
  })

  it('falls back to the first tab for an unknown hash', () => {
    expect(resolveActiveTab('#nope', slugs)).toBe('site-settings')
    expect(resolveActiveTab('#', slugs)).toBe('site-settings')
  })

  it('decodes percent-encoded hashes and tolerates malformed ones', () => {
    expect(resolveActiveTab('#integr%61tions', slugs)).toBe('integrations')
    expect(resolveActiveTab('#%E0%A4%A', slugs)).toBe('site-settings')
  })

  it('returns an empty string when there are no tabs', () => {
    expect(resolveActiveTab('#anything', [])).toBe('')
  })
})

describe('parseSettingsHash', () => {
  const tabs = ['identity', 'pages-urls', 'languages']

  it('reads a tab, and an optional section after a slash', () => {
    expect(parseSettingsHash('#pages-urls', tabs)).toEqual({ tab: 'pages-urls', section: '' })
    expect(parseSettingsHash('#pages-urls/domain-settings', tabs)).toEqual({ tab: 'pages-urls', section: 'domain-settings' })
  })

  it('falls back to the first tab and no section for an unknown tab', () => {
    expect(parseSettingsHash('#nope/x', tabs)).toEqual({ tab: 'identity', section: '' })
    expect(parseSettingsHash('', [])).toEqual({ tab: '', section: '' })
  })
})

describe('Legacy settings addresses', () => {
  it('every old page path points at a tab that exists', () => {
    for (const target of Object.values(LEGACY_SETTINGS_PATHS)) {
      const [path, hash] = target.split('#')
      const page = SETTINGS_PAGES.find((p) => p.path === path)
      expect(page, target).toBeDefined()
      const tab = (hash ?? '').split('/')[0]
      expect(page!.tabs.some((t) => t.key === tab), target).toBe(true)
    }
  })

  it('finds where a global moved to', () => {
    expect(locateSettingsGlobal('integrations')).toEqual({ path: '/settings/system', tab: 'integrations', section: 'integrations-google' })
    expect(locateSettingsGlobal('nope')).toBeNull()
  })
})

describe('Site page tabs config', () => {
  it('lists the Identity, Pages and URLs, Languages and Features tabs', () => {
    const site = SETTINGS_PAGES.find((p) => p.key === 'site')!
    expect(site.tabs.map((t) => t.key)).toEqual(['identity', 'pages-urls', 'languages', 'features', 'speed'])
  })
})
