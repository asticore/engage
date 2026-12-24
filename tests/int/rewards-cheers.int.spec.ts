// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'

import { markSeen, setCheerLevel, waitingCheers } from '@/features/rewards/cheers'
import { cheerCount, newestPerAction, scoreAwards, streakAwards } from '@/features/rewards/milestones'
import { recordReward, type RewardsD1 } from '@/features/rewards/store'
import { up } from '@/migrations/20270418_100000_rewards_events'

const NOW = new Date('2026-12-24T12:00:00Z')

describe('milestones', () => {
  it('celebrates streak marks only when this week is done', () => {
    const streak = (weeks: number, status: 'done' | 'open') => ({ weeks, longest: weeks, status, pauseFree: true })
    for (const weeks of [4, 12, 26, 52]) expect(streakAwards(streak(weeks, 'done'), '2026-12-21')).toEqual([{ action: 'streak.reach', itemId: `weeks:${weeks}:2026-12-21` }])
    expect(streakAwards(streak(5, 'done'), '2026-12-21')).toEqual([])
    expect(streakAwards(streak(4, 'open'), '2026-12-21')).toEqual([])
  })

  it('gives the score marks reached', () => {
    expect(scoreAwards(79)).toEqual([])
    expect(scoreAwards(80).map((a) => a.itemId)).toEqual(['score:80'])
    expect(scoreAwards(95).map((a) => a.itemId)).toEqual(['score:80', 'score:90'])
  })

  it('reads the number and keeps the newest of a kind', () => {
    expect(cheerCount('weeks:12:2026-12-21')).toBe(12)
    expect(cheerCount('stage:2')).toBe(2)
    const list = [{ id: 1, action: 'score.reach', itemId: 'score:80' }, { id: 2, action: 'sale.first', itemId: 'orders:1' }, { id: 3, action: 'score.reach', itemId: 'score:90' }]
    expect(newestPerAction(list).map((c) => c.id)).toEqual([2, 3])
  })
})

describe('waiting celebrations', () => {
  let db: D1Database
  let d1: RewardsD1
  const add = (action: string, itemId: string, day = '2026-12-24') => recordReward(d1, { userId: 7, action, itemId, points: 0, day })

  beforeEach(async () => {
    const raw = new DatabaseSync(':memory:')
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    await up({ db: { run: async (q: unknown) => raw.exec(text(q)) } } as never)
    db = {
      exec: async (query: string) => raw.exec(query),
      prepare: (query: string) => ({
        bind: (...args: never[]) => ({
          all: async () => ({ results: raw.prepare(query).all(...args) }),
          first: async () => raw.prepare(query).get(...args) ?? null,
          run: async () => raw.prepare(query).run(...args),
        }),
      }),
    } as unknown as D1Database
    d1 = db as unknown as RewardsD1
    await db.exec('CREATE TABLE IF NOT EXISTS eg_engage_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  })

  it('returns recent unseen milestones, not page publishes, and forgets the seen ones', async () => {
    await add('page.publish', 'pages:1')
    await add('sale.first', 'orders:0', '2026-11-01')
    await add('sale.first', 'orders:1')
    const waiting = await waitingCheers(db, 7, NOW)
    expect(waiting.cheers.map((c) => c.itemId)).toEqual(['orders:1'])
    await markSeen(db, 7, waiting.cheers[0]!.id)
    expect((await waitingCheers(db, 7, NOW)).cheers).toEqual([])
  })

  it('shows nothing when off and starts from now when switched on again', async () => {
    await setCheerLevel(db, 7, 'off')
    await add('score.reach', 'score:80')
    expect(await waitingCheers(db, 7, NOW)).toEqual({ level: 'off', cheers: [] })
    await setCheerLevel(db, 7, 'all')
    expect((await waitingCheers(db, 7, NOW)).cheers).toEqual([])
  })

  it('keeps unseen milestones when going from all to milestones only', async () => {
    await add('sale.first', 'orders:1')
    await setCheerLevel(db, 7, 'milestones')
    const waiting = await waitingCheers(db, 7, NOW)
    expect(waiting.level).toBe('milestones')
    expect(waiting.cheers).toHaveLength(1)
  })
})
