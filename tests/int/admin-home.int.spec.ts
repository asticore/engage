// @vitest-environment node
import { describe, expect, it } from 'vitest'

import type { Engine, EngineRequest } from '@/engine'
import type { ResolvedGroup } from '@/components/admin/shared/resolveEntities'
import { sparklinePoints } from '@/admin/charts/Sparkline'
import type { HomeTask } from '@/features/taskboard/homeTasks'
import { t, type UiStringKey, type UiStringVars } from '@/features/uiStrings'
import { countByDay, getCreatedTimes, getStatTiles, greetingFor, startOfDays, weekTrend } from '@/views/dashboard/dashboardData'
import { pickNextStep } from '@/views/dashboard/nextStep'
import { describeChange } from '@/views/dashboard/StatTileLink'

const NOW = new Date('2026-12-24T09:00:00.000Z')
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString()
const REQ = { user: { id: 1 } } as unknown as EngineRequest
const english = (key: UiStringKey, vars?: UiStringVars) => t(key, 'en', vars)

describe('week trend', () => {
  it('counts back from now in 24 hour steps, not calendar days', () => {
    expect(weekTrend([hoursAgo(1), hoursAgo(23), hoursAgo(25), hoursAgo(167), hoursAgo(169), hoursAgo(335), hoursAgo(337)], NOW, 100)).toEqual({
      days: [1, 0, 0, 0, 0, 1, 2],
      thisWeek: 4,
      lastWeek: 2,
    })
  })
  it('gives no comparison when the read failed or was cut short inside the two weeks', () => {
    expect(weekTrend(null, NOW, 100)).toBeNull()
    expect(weekTrend([hoursAgo(1), hoursAgo(2)], NOW, 2)).toBeNull()
    expect(weekTrend([hoursAgo(1), hoursAgo(400)], NOW, 2)).toMatchObject({ thisWeek: 1, lastWeek: 0 })
  })
  it('counts per calendar day for the 30-day chart', () => {
    expect(startOfDays(3, NOW).toISOString()).toBe('2026-12-22T00:00:00.000Z')
    expect(countByDay(['2026-12-24T01:00:00.000Z', '2026-12-22T23:59:00.000Z', '2026-12-01T00:00:00.000Z'], 3, NOW)).toEqual([
      { day: '2026-12-22', count: 1 },
      { day: '2026-12-23', count: 0 },
      { day: '2026-12-24', count: 1 },
    ])
    expect(countByDay(null, 3, NOW)).toBeNull()
  })
})

describe('stat tiles', () => {
  const entity = (slug: string) => ({ type: 'collections', slug, label: slug, singular: slug, href: `/admin/${slug}` })
  const groups = [{ entities: [entity('pages'), entity('orders'), entity('media')] }] as unknown as ResolvedGroup[]
  const engine = (fail: string[] = []) =>
    ({
      count: async ({ collection, req }: { collection: string; req: unknown }) => {
        if (req !== REQ) throw new Error('read without the signed-in user')
        if (fail.includes(collection)) throw new Error('no table')
        return { totalDocs: 40 }
      },
      find: async ({ collection, req }: { collection: string; req: unknown }) => {
        if (req !== REQ) throw new Error('read without the signed-in user')
        if (fail.includes(`${collection}:dates`)) throw new Error('refused')
        return { docs: [{ id: 1, createdAt: hoursAgo(30) }] }
      },
    }) as unknown as Engine

  it('shows orders for the last 7 days and totals for the rest', async () => {
    const tiles = await getStatTiles(engine(), groups, NOW, Promise.resolve([hoursAgo(2), hoursAgo(3), hoursAgo(200)]), REQ)
    expect(tiles.map(({ slug, count, weekly }) => [slug, count, weekly])).toEqual([['pages', 40, false], ['orders', 2, true], ['media', 40, false]])
    expect(tiles[0]!.trend).toMatchObject({ thisWeek: 1, lastWeek: 0 })
  })
  it('keeps the total without a trend when only the dates fail, and drops the tile when the count fails', async () => {
    const tiles = await getStatTiles(engine(['media', 'pages:dates']), groups, NOW, Promise.resolve(null), REQ)
    expect(tiles.map(({ slug, count, weekly, trend }) => [slug, count, weekly, trend])).toEqual([['pages', 40, false, null], ['orders', 40, false, null]])
    expect(await getCreatedTimes(engine(['pages:dates']), 'pages', NOW, REQ)).toBeNull()
  })
  it('says what changed in words, and never claims a net change for a total', () => {
    const change = (weekly: boolean, thisWeek: number, lastWeek: number) => describeChange({ weekly, trend: { days: [], thisWeek, lastWeek } }, english, 'en')
    expect(change(true, 12, 9)).toEqual({ text: 'Up 3 on last week', direction: 'up' })
    expect(change(true, 9, 12)).toEqual({ text: 'Down 3 on last week', direction: 'down' })
    expect(change(true, 5, 5)).toEqual({ text: 'Same as last week', direction: null })
    expect(change(false, 2, 9)).toEqual({ text: '2 added in the last 7 days', direction: 'up' })
    expect(change(false, 0, 9)).toEqual({ text: 'None added in the last 7 days', direction: null })
    expect(describeChange({ weekly: true, trend: null }, english, 'en')).toBeNull()
  })
  it('draws the sparkline from zero, also when every day is zero', () => {
    expect(sparklinePoints([0, 2]).split(' ')).toEqual(['3.0,25.0', '97.0,3.0'])
    expect(sparklinePoints([0, 0]).split(' ')).toEqual(['3.0,25.0', '97.0,25.0'])
  })
})

describe('next step', () => {
  const me = { id: 1, isAdmin: true }
  const task = (over: Partial<HomeTask>): HomeTask => ({ id: 1, title: 'x', description: '', assigneeId: 1, dueDate: null, priority: 'normal', kind: 'setup', key: null, href: '/x', meta: {}, createdBy: null, done: false, ...over })
  const pick = (tasks: HomeTask[], who = me) => pickNextStep(tasks, who, '2026-12-24')?.title ?? null

  it('puts an approval first, then overdue work, then the setup steps in order', () => {
    const footer = task({ title: 'footer', key: 'setup:footer' })
    const logo = task({ title: 'logo', key: 'setup:site-name-logo' })
    const late = task({ title: 'late', kind: 'task', dueDate: '2026-12-01' })
    const approval = task({ title: 'approval', kind: 'approval' })
    const other = task({ title: 'other', kind: 'task' })
    expect(pick([other, footer, logo, late, approval])).toBe('approval')
    expect(pick([other, footer, logo, late])).toBe('late')
    expect(pick([other, footer, logo])).toBe('logo')
    expect(pick([other])).toBe('other')
  })
  it('skips finished tasks, tasks with no screen, and tasks for someone else', () => {
    expect(pick([task({ done: true }), task({ href: null }), task({ assigneeId: 2 })])).toBeNull()
    expect(pick([task({ assigneeId: null })])).toBe('x')
    expect(pick([task({ assigneeId: null })], { id: 1, isAdmin: false })).toBeNull()
  })
})

describe('greeting', () => {
  it("follows the site's time zone, and falls back to UTC", () => {
    expect(greetingFor(NOW, 'Australia/Sydney')).toBe('Good evening')
    expect(greetingFor(NOW, 'America/New_York')).toBe('Good morning')
    expect(greetingFor(new Date('2026-12-24T13:30:00.000Z'), 'Australia/Sydney')).toBe('Good morning')
    expect(greetingFor(NOW, null)).toBe('Good morning')
    expect(greetingFor(NOW, 'Not/AZone')).toBe('Good morning')
  })
})
