// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ownRewardsChoice, saveRewardsSettings, setOwnRewards } from '@/features/rewards/gate'
import { recordReward, type RewardsD1 } from '@/features/rewards/store'
import { addHoliday, loadStreak, readHolidays, removeHoliday } from '@/features/rewards/streakStore'
import { up } from '@/migrations/20270418_100000_rewards_events'

const db = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => db.current }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'Pacific/Auckland' }) }))

const user = { id: 7, roles: ['editor'] }
const at = (iso: string) => vi.setSystemTime(new Date(iso))
const act = (day: string, action = 'page.publish') => recordReward(db.current as RewardsD1, { userId: 7, action, itemId: 'pages:1', points: 10, day })

describe('streak store', () => {
  let raw: DatabaseSync

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    raw = new DatabaseSync(':memory:')
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    await up({ db: { run: async (q: unknown) => raw.exec(text(q)) } } as never)
    db.current = {
      exec: async (query: string) => raw.exec(query),
      prepare: (query: string) => ({
        bind: (...args: never[]) => ({
          all: async () => ({ results: raw.prepare(query).all(...args) }),
          first: async () => raw.prepare(query).get(...args) ?? null,
          run: async () => raw.prepare(query).run(...args),
        }),
      }),
    }
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('counts weeks in the site time zone, saves the finished ones and leaves out automation runs', async () => {
    // Sunday 20 December 12:00 UTC is already Monday 21 December in Auckland.
    at('2026-12-20T12:00:00Z')
    await act('2026-12-08')
    await act('2026-12-15')
    await act('2026-12-21', 'automation.run')
    expect(await loadStreak(user)).toEqual({ weeks: 2, longest: 2, status: 'open', pauseFree: true })
    const saved = raw.prepare("SELECT value FROM eg_engage_meta WHERE key = 'rewards_streak:7'").get() as { value: string }
    expect(JSON.parse(saved.value)).toMatchObject({ through: '2026-12-14', count: 2 })
    await act('2026-12-21')
    expect(await loadStreak({ ...user })).toMatchObject({ weeks: 3, status: 'done' })
  })

  it('returns nothing and reads no events when the layer is off for the person', async () => {
    at('2026-12-22T00:00:00Z')
    await act('2026-12-15')
    await setOwnRewards(7, false)
    expect(await loadStreak(user)).toBeNull()
    expect(await loadStreak({ id: 8, roles: ['viewer'] })).toBeNull()
    expect(raw.prepare("SELECT 1 FROM eg_engage_meta WHERE key = 'rewards_streak:7'").get()).toBeUndefined()
  })

  it('keeps the streak through weeks switched off by the person or by the owner', async () => {
    at('2026-11-10T00:00:00Z')
    await act('2026-11-10')
    await setOwnRewards(7, false)
    at('2026-11-30T00:00:00Z')
    await setOwnRewards(7, true)
    expect(await ownRewardsChoice(user)).toEqual({ on: true })
    expect(await loadStreak(user)).toMatchObject({ weeks: 1, status: 'open', pauseFree: true })
    await act('2026-11-30')
    await saveRewardsSettings({ on: false, roles: ['admin', 'editor'], board: false })
    at('2026-12-28T00:00:00Z')
    await saveRewardsSettings({ on: true, roles: ['admin', 'editor'], board: false })
    expect(await loadStreak({ ...user })).toMatchObject({ weeks: 2, pauseFree: true })
  })

  it('adds and removes holidays, and they protect the weeks they touch', async () => {
    at('2026-12-01T00:00:00Z')
    await act('2026-12-01')
    await ownRewardsChoice(user)
    expect(await addHoliday(user, { from: '2026-11-20', to: '2026-12-10' })).toBeNull()
    expect(await addHoliday(user, { from: '2026-12-08', to: '2026-12-22' })).toEqual([{ from: '2026-12-08', to: '2026-12-22' }])
    expect(await addHoliday(user, { from: '2027-02-01', to: '2027-02-02' })).toHaveLength(2)
    expect(await removeHoliday(user, '2027-02-01')).toHaveLength(1)
    at('2026-12-28T00:00:00Z')
    expect(await loadStreak(user)).toMatchObject({ weeks: 1, status: 'open', pauseFree: true })
    expect(await readHolidays(7)).toEqual([])
  })
})
