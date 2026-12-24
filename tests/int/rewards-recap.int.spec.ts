// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setOwnRewards } from '@/features/rewards/gate'
import { loadMondayRecap, loadRecap } from '@/features/rewards/recap'
import { up } from '@/migrations/20270418_100000_rewards_events'

const db = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => db.current }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'UTC' }) }))

const user = { id: 1, roles: ['admin'] } as never
let raw: DatabaseSync

const event = (action: string, day: string, points: number): void => {
  raw.prepare('INSERT INTO eg_rewards_events (user_id, action, item_id, points, day, created_at) VALUES (1, ?, ?, ?, ?, ?)').run(action, `${action}:${day}`, points, day, `${day}T09:00:00Z`)
}

describe('points recap', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Monday 28 December 2026: last week is 21 to 27 December.
    vi.setSystemTime(new Date('2026-12-28T12:00:00Z'))
    raw = new DatabaseSync(':memory:')
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    await up({ db: { run: async (q: unknown) => raw.exec(text(q)) } } as never)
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
    event('page.publish', '2026-12-20', 100)
    event('page.publish', '2026-12-21', 30)
    event('post.publish', '2026-12-27', 10)
    event('badge.first-page', '2026-12-22', 0)
    event('page.update', '2026-12-28', 7)
    expect(await loadRecap(user)).toEqual({ points: 40, badges: 1 })
    expect(await loadMondayRecap(user)).toEqual({ points: 40, badges: 1 })
  })

  it('shows nothing for an empty week, on other days, or when switched off', async () => {
    expect(await loadRecap(user)).toBeNull()
    event('page.publish', '2026-12-22', 30)
    vi.setSystemTime(new Date('2026-12-29T12:00:00Z'))
    expect(await loadMondayRecap(user)).toBeNull()
    await setOwnRewards(1, false)
    expect(await loadRecap(user)).toBeNull()
  })
})
