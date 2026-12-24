// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AdminUiServer } from '@/admin/i18n/serverUi'
import { giveAwards } from '@/features/rewards/award'
import { measureBadges, nextBadge, visibleBadges, type Badge } from '@/features/rewards/badges'
import { loadBadges, noteSiteFacts } from '@/features/rewards/badgeStore'
import { levelOf } from '@/features/rewards/levels'
import { saveRewardsSettings } from '@/features/rewards/gate'
import { eventsAfter, recordReward, totalPoints, type RewardsD1 } from '@/features/rewards/store'
import { loadStreak } from '@/features/rewards/streakStore'
import { BadgeSection } from '@/features/rewards/ui/BadgeSection'
import { UI_STRING_SOURCE, type UiStringKey } from '@/features/uiStrings/keys'
import { up } from '@/migrations/20270418_100000_rewards_events'

const state = vi.hoisted(() => ({ db: null as unknown, work: [] as Promise<unknown>[] }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => state.db }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'UTC' }) }))
vi.mock('@/features/webhooks/after', () => ({ after: (work: Promise<unknown>) => state.work.push(work) }))
vi.mock('@/admin/adminRoute/AdminLink', () => ({ AdminLink: ({ path, children }: { path: string; children: unknown }) => createElement('a', { href: path }, children as never) }))

const admin = { id: 1, roles: ['admin'] }
const editor = { id: 7, roles: ['editor'] }
const find = (badges: Badge[] | null, id: string) => badges?.find((b) => b.id === id)
const ids = (badges: Badge[] | null) => badges?.map((b) => b.id)

describe('badge rules', () => {
  const none = { pages: 0, posts: 0, automations: 0 }

  it('names the open badge closest to done as the next one', () => {
    expect(nextBadge(measureBadges({}, { counts: none }))?.id).toBe('first-page')
    expect(nextBadge(measureBadges({ 'first-page': '2026-12-01' }, { counts: { ...none, posts: 7 }, weeks: 3 }))?.id).toBe('posts-10')
    expect(nextBadge([{ id: 'first-page', earnedOn: '2026-12-01', value: 1, goal: 1 }])).toBeNull()
  })

  it('hides site results from people who cannot see those numbers, but never an earned badge', () => {
    const badges = measureBadges({ 'first-sale': '2026-12-01' }, { counts: none, paidOrders: 3 })
    expect(ids(visibleBadges(badges, { admin: false, shop: true }))).toEqual(['first-page', 'posts-10', 'first-sale', 'streak-52'])
    expect(ids(visibleBadges(badges, { admin: true, shop: false }))).not.toContain('orders-100')
  })

  it('has no SEO number before the first audit', () => {
    expect(find(measureBadges({}, { counts: none }), 'seo-perfect')).toMatchObject({ value: null, goal: 0 })
    expect(find(measureBadges({}, { counts: none, facts: { seoGood: 0, seoTotal: 0 } }), 'seo-perfect')).toMatchObject({ value: null })
  })
})

describe('badge store', () => {
  let raw: DatabaseSync
  let queries: string[]
  const actions = () => raw.prepare("SELECT user_id, action FROM eg_rewards_events WHERE action LIKE 'badge.%' ORDER BY id").all().map((r) => `${String(r.user_id)} ${String(r.action)}`)
  const settled = async () => {
    await Promise.all(state.work.splice(0))
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T10:00:00Z') })
    raw = new DatabaseSync(':memory:')
    queries = []
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    await up({ db: { run: async (q: unknown) => raw.exec(text(q)) } } as never)
    raw.exec('CREATE TABLE eg_orders (id INTEGER PRIMARY KEY, paid_at TEXT)')
    const bound = (query: string, args: never[]) => ({
      all: async () => (queries.push(query), { results: raw.prepare(query).all(...args) }),
      first: async () => (queries.push(query), raw.prepare(query).get(...args) ?? null),
      run: async () => (queries.push(query), raw.prepare(query).run(...args)),
    })
    state.db = { exec: async (query: string) => raw.exec(query), prepare: (query: string) => ({ ...bound(query, []), bind: (...args: never[]) => bound(query, args) }) }
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('gives the first page badge with the award, once, for 0 points, and sends it to the browser as an event', async () => {
    await giveAwards(editor, [{ action: 'page.publish', itemId: 'pages:1' }])
    await giveAwards(editor, [{ action: 'page.publish', itemId: 'pages:2' }])
    expect(actions()).toEqual(['7 badge.first-page'])
    expect(await totalPoints(state.db as RewardsD1, 7)).toBe(40)
    expect((await eventsAfter(state.db as RewardsD1, 7, 0)).map((e) => e.action)).toContain('badge.first-page')
    expect(find(await loadBadges(editor, true), 'first-page')).toEqual({ id: 'first-page', earnedOn: '2026-12-24', value: 2, goal: 1 })
  })

  it('counts different posts, whether published or updated', async () => {
    for (let i = 1; i <= 9; i++) await giveAwards(editor, [{ action: i % 2 ? 'post.publish' : 'post.update', itemId: `posts:${i}` }])
    await giveAwards(editor, [{ action: 'post.update', itemId: 'posts:1' }])
    expect(find(await loadBadges({ ...editor }, true), 'posts-10')).toMatchObject({ earnedOn: null, value: 9 })
    await giveAwards(editor, [{ action: 'post.publish', itemId: 'posts:10' }])
    expect(find(await loadBadges({ ...editor }, true), 'posts-10')).toMatchObject({ earnedOn: '2026-12-24', value: 10 })
  })

  it('reads the events only until the copy is saved', async () => {
    await loadBadges({ ...editor }, true)
    queries = []
    await loadBadges({ ...editor }, true)
    expect(queries.filter((q) => q.includes('COUNT(DISTINCT item_id)'))).toEqual([])
  })

  it('counts paid orders for admins only, and keeps the badge when orders are deleted', async () => {
    raw.exec("INSERT INTO eg_orders (paid_at) VALUES ('2026-12-01'), (NULL)")
    expect(find(await loadBadges({ ...admin }, true), 'orders-100')).toMatchObject({ value: 1, goal: 100 })
    expect(ids(await loadBadges({ ...editor }, true))).toEqual(['first-page', 'posts-10', 'streak-52'])
    raw.exec('DELETE FROM eg_orders')
    expect(find(await loadBadges({ ...admin }, true), 'first-sale')).toMatchObject({ earnedOn: '2026-12-24' })
    expect(actions()).toEqual(['1 badge.first-sale'])
  })

  it('keeps the best visitor number and gives a perfect audit at once', async () => {
    noteSiteFacts(admin, { visitors: 700 })
    await settled()
    noteSiteFacts(admin, { visitors: 300 })
    noteSiteFacts(editor, { visitors: 5000 })
    await settled()
    expect(find(await loadBadges({ ...admin }, false), 'visitors-1000')).toMatchObject({ value: 700, earnedOn: null })
    noteSiteFacts(admin, { seoGood: 4, seoTotal: 4 })
    await settled()
    noteSiteFacts(admin, { seoGood: 4, seoTotal: 6 })
    await settled()
    expect(find(await loadBadges({ ...admin }, false), 'seo-perfect')).toMatchObject({ earnedOn: '2026-12-24', value: 4, goal: 6 })
  })

  it('does not count an earned badge as work for the streak', async () => {
    await recordReward(state.db as RewardsD1, { userId: 7, action: 'badge.first-page', itemId: 'badge', points: 0, day: '2026-12-24', once: true })
    expect(await loadStreak({ ...editor })).toMatchObject({ weeks: 0, status: 'none' })
  })

  it('shows and stores nothing when rewards are off', async () => {
    await saveRewardsSettings({ on: false, roles: ['admin', 'editor'], board: false })
    raw.exec("INSERT INTO eg_orders (paid_at) VALUES ('2026-12-01')")
    noteSiteFacts(admin, { visitors: 5000 })
    await settled()
    expect(await loadBadges({ ...admin }, true)).toBeNull()
    expect(actions()).toEqual([])
    expect(raw.prepare("SELECT 1 FROM eg_engage_meta WHERE key = 'rewards_facts'").get()).toBeUndefined()
  })
})

describe('badge grid', () => {
  const ui = {
    locale: 'en',
    t: (key: UiStringKey, vars: Record<string, string | number> = {}) => UI_STRING_SOURCE[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name])),
  } as unknown as AdminUiServer
  const badges = measureBadges({ 'first-page': '2026-12-01' }, { counts: { pages: 3, posts: 7, automations: 0 }, weeks: 2, facts: { visitors: 640 } })
  const draw = (all: boolean) => renderToStaticMarkup(createElement(BadgeSection, { all, badges, ui }))

  it('shows earned badges and only the next one on Home', () => {
    const html = draw(false)
    expect(html.match(/<li/g)).toHaveLength(2)
    expect(html).toContain('Earned Dec 1, 2026')
    expect(html).toContain('7 of 10 posts')
    expect(html).toContain('badge-card--open')
    expect(html).toContain('href="/settings/my-preferences"')
  })

  it('shows every badge on My preferences, without a number where none is known', () => {
    const html = draw(true)
    expect(html.match(/<li/g)).toHaveLength(8)
    expect(html).toContain('640 of 1,000 visitors')
    expect(html).not.toContain('are green')
  })
})

describe('trophy room', () => {
  it('shows the numbers, the earned badges and what comes next', () => {
    const ui = { locale: 'en', t: (key: string, v?: Record<string, string>) => (UI_STRING_SOURCE[key as UiStringKey] ?? key).replace(/\{(\w+)\}/g, (_, n: string) => String(v?.[n])) } as unknown as AdminUiServer
    const badges = measureBadges({ 'first-page': '2026-12-24' }, { counts: { pages: 1, posts: 7, automations: 0 } })
    const html = renderToStaticMarkup(createElement(BadgeSection, { badges, stats: { weekPoints: 340, longest: 6, total: 700, level: levelOf(700) }, ui }))
    for (const text of ['Trophy room', 'Launcher', 'Points this week', '340', 'Longest streak (weeks)', 'First page', 'Next up', '10 posts']) expect(html).toContain(text)
  })
})
