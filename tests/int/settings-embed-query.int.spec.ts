import { createElement as h } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/admin/settings/security',
  useSearchParams: () => new URLSearchParams(),
}))

import { embeddedScreens, SETTINGS_PAGES } from '@/admin/settingsPages'
import { EmbedFrame, useScreenNav } from '@/admin/settings/EmbedFrame'
import { embedLinkQuery, readEmbedQuery, withEmbedQuery } from '@/admin/settings/embedQuery'
import { hideReplacedLook } from '@/admin/settings/replacedLook'
import { groupStatus, linkStatus } from '@/admin/settings/sectionStatus'
import { globalConfigs } from '@/localapi/registry'
import { settingFields } from '@/admin/settings/settingsFields'

const KEY = 'embed-activity-log'

describe('query of an embedded screen', () => {
  it('round-trips through one parameter, keeping the other screens and tabs', () => {
    const search = withEmbedQuery('?tabs=sign-in&embed-users=q%3Dbo', { key: KEY, tab: 'activity-log', query: 'person=a%26b%40x.com&page=2' })
    const outer = Object.fromEntries(new URLSearchParams(search))
    expect(readEmbedQuery(outer, KEY)).toEqual({ person: 'a&b@x.com', page: '2' })
    expect(readEmbedQuery(outer, 'embed-users')).toEqual({ q: 'bo' })
    expect(outer.tabs).toBe('sign-in,activity-log')
  })

  it('keeps repeated names as a list and drops the parameter when the query is empty', () => {
    expect(readEmbedQuery({ [KEY]: 'f=a&f=b' }, KEY)).toEqual({ f: ['a', 'b'] })
    expect(withEmbedQuery(`?${KEY}=page%3D2`, { key: KEY, tab: 'x', query: '' })).toBe('?tabs=x')
    expect(readEmbedQuery(undefined, KEY)).toEqual({})
  })

  it('only takes links back to the screen itself', () => {
    const path = '/admin/users/users'
    expect(embedLinkQuery('?page=2', path)).toBe('page=2')
    expect(embedLinkQuery('?', path)).toBe('')
    expect(embedLinkQuery(path, path)).toBe('')
    expect(embedLinkQuery(`${path}?status=banned`, path)).toBe('status=banned')
    for (const other of [`${path}/4`, '/admin/users', '#x', 'https://example.com/?a=1', '//example.com/admin/users/users']) expect(embedLinkQuery(other, path)).toBeNull()
  })
})

describe('EmbedFrame', () => {
  beforeEach(() => {
    push.mockClear()
    window.history.replaceState(null, '', '/admin/settings/security?tabs=sign-in#activity-log')
  })
  afterEach(cleanup)
  const frame = (child: React.ReactNode) =>
    render(h(EmbedFrame, { screen: '/security/activity', sectionKey: KEY, tabKey: 'activity-log', query: 'trash=1', children: child }))
  const target = (inner: string) => `/admin/settings/security${withEmbedQuery('?tabs=sign-in', { key: KEY, tab: 'activity-log', query: inner })}#activity-log/${KEY}`

  it('keeps paging links in the tab and leaves other links alone', () => {
    frame([h('a', { key: 1, href: '?page=2' }, 'Older'), h('a', { key: 2, href: '#x' }, 'Other')])
    expect(fireEvent.click(screen.getByText('Older'))).toBe(false)
    expect(push).toHaveBeenCalledWith(target('page=2'), { scroll: false })
    push.mockClear()
    fireEvent.click(screen.getByText('Other'))
    fireEvent.click(screen.getByText('Older'), { ctrlKey: true })
    expect(push).not.toHaveBeenCalled()
  })

  it('keeps a get form in the tab, without empty fields, and skips forms that handle themselves', () => {
    const own = vi.fn((e: React.FormEvent) => e.preventDefault())
    frame([
      h('form', { key: 1, method: 'get', 'aria-label': 'filter' }, h('input', { name: 'person', defaultValue: 'ann' }), h('input', { name: 'from', defaultValue: '' })),
      h('form', { key: 2, 'aria-label': 'own', onSubmit: own }, h('input', { name: 'q', defaultValue: 'x' })),
    ])
    expect(fireEvent.submit(screen.getByLabelText('filter'))).toBe(false)
    expect(push).toHaveBeenCalledWith(target('person=ann'), { scroll: false })
    push.mockClear()
    fireEvent.submit(screen.getByLabelText('own'))
    expect(own).toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })

  it('gives a screen its own address and query', () => {
    const Probe = () => {
      const nav = useScreenNav()
      return h('button', { onClick: () => nav.push(`${nav.pathname}?q=z`) }, `${nav.pathname} ${nav.searchParams.get('trash')}`)
    }
    frame(h(Probe))
    fireEvent.click(screen.getByText('/admin/security/activity 1'))
    expect(push).toHaveBeenCalledWith(target('q=z'), { scroll: false })
  })
})

describe('settings screens in the palette list', () => {
  it('lists Theming, Roles and Interface languages with a link to their own card', () => {
    const paths = Object.fromEntries(embeddedScreens().map((s) => [s.label, s.path]))
    expect(paths.Theming).toBe('/settings/design#theme/embed-theming')
    expect(paths.Roles).toBe('/settings/security#people-roles/embed-roles')
    expect(paths['Interface languages']).toBe('/settings/site#languages/embed-interface-languages')
  })

  it('every collection card and screen that can be embedded is', () => {
    const links = SETTINGS_PAGES.flatMap((p) => p.tabs.flatMap((t) => t.sections)).flatMap((s) => (s.kind === 'link' && !(s as { embed?: boolean }).embed && !(s as { href: string }).href.startsWith('/settings/system#') ? [(s as { label: string }).label] : []))
    // Left as links on purpose: another site, the update window, and pointers to a tab that is already in Settings.
    expect(links.sort()).toEqual(['Abandoned cart emails', 'Google Analytics', 'Site updates'])
  })
})

describe('group status chips', () => {
  const fieldsOf = (slug: string) => globalConfigs.find((g) => g.slug === slug)!.fields
  it('reads a group enabled switch, with its default when never saved', () => {
    expect(groupStatus('site-pages', ['maintenance'], fieldsOf('site-pages'), { maintenance: { enabled: true } })).toEqual({ label: 'On', tone: 'on' })
    expect(groupStatus('seo-settings', ['sitemap'], fieldsOf('seo-settings'), {})).toEqual({ label: 'On', tone: 'on' })
    expect(groupStatus('seo-settings', ['indexNow'], fieldsOf('seo-settings'), {})).toEqual({ label: 'Off', tone: 'off' })
    expect(groupStatus('seo-settings', ['templates'], fieldsOf('seo-settings'), {})).toBeNull()
    expect(groupStatus('seo-settings', undefined, fieldsOf('seo-settings'), {})).toBeNull()
  })
  it('names the clear states of features, indexing and Google tags', () => {
    expect(groupStatus('site-settings', ['features'], [], { features: { shop: true, events: true, chat: false } })).toEqual({ label: '2 on', tone: 'on' })
    expect(groupStatus('seo-settings', ['indexing'], [], { indexing: { allowIndexing: false } })?.tone).toBe('off')
    expect(groupStatus('integrations', ['google'], [], { google: { ga4Enabled: true } })).toEqual({ label: '1 on', tone: 'on' })
  })
  it('reads security switches for link cards', () => {
    expect(linkStatus('API keys', { 'security-settings': { apiKeysEnabled: true } })).toEqual({ label: 'On', tone: 'on' })
    expect(linkStatus('Password groups', {})).toBeNull()
  })
})

describe('old portal colours', () => {
  const fields = globalConfigs.find((g) => g.slug === 'site-settings')!.fields
  const hidden = (saved: boolean) => settingFields(hideReplacedLook('site-settings', fields, saved)).filter((f) => f.path.startsWith('theme.') && f.hidden).map((f) => f.path)
  it('are hidden once a theme is saved, and the fonts stay', () => {
    expect(hidden(false)).toEqual([])
    expect(hidden(true)).toEqual(['theme.primaryColor', 'theme.accentColor', 'theme.backgroundColor'])
  })
})
