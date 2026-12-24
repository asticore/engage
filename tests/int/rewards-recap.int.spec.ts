// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setOwnRewards } from '@/features/rewards/gate'
import { loadMondayRecap, loadRecap } from '@/features/rewards/recap'
import { recordReward, type RewardsD1 } from '@/features/rewards/store'
import { rewardsTables } from '../helpers/rewardsTables'

const db = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => db.current }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'UTC' }) }))

const user = { id: 1, roles: ['admin'] } as never
let raw: DatabaseSync

const event = async (action: string, day: string, points: number): Promise<void> => {
  await recordReward(db.current as RewardsD1, { userId: 1, action, itemId: `${action}:${day}`, points, day })
}

describe('points recap', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Monday 28 December 2026: last week is 21 to 27 December.
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'))
    raw = new DatabaseSync(':memory:')
    await rewardsTables(raw)
    raw.exec('CREATE TABLE eg_engage_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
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
  afterEach(() => vi.useRealTimers())

  it('adds up last week only', async () => {
    await event('page.publish', '2026-12-20', 100)
    await event('page.publish', '2026-12-21', 30)
    await event('post.publish', '2026-12-27', 10)
    await event('badge.first-page', '2026-12-22', 0)
    await event('page.update', '2026-12-28', 7)
    expect(await loadRecap(user)).toEqual({ points: 40, badges: 1 })
    expect(await loadMondayRecap(user)).toEqual({ points: 40, badges: 1 })
  })

  it('shows nothing for an empty week, on other days, or when switched off', async () => {
    expect(await loadRecap(user)).toBeNull()
    await event('page.publish', '2026-12-22', 30)
    vi.setSystemTime(new Date('2026-12-29T12:00:00Z'))
    expect(await loadMondayRecap(user)).toBeNull()
    await setOwnRewards(1, false)
    expect(await loadRecap(user)).toBeNull()
  })
})
