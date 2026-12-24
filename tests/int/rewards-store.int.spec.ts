// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'

import { activeDays, eventsAfter, lastEventId, pointsBetween, recordReward, totalPoints, type RewardEvent, type RewardsD1 } from '@/features/rewards/store'
import { up } from '@/migrations/20270418_100000_rewards_events'

const event = (over: Partial<RewardEvent> = {}): RewardEvent => ({ userId: 1, action: 'page.publish', itemId: 'pages:12', points: 20, day: '2026-12-24', ...over })

describe('rewards store', () => {
  let raw: DatabaseSync
  let d1: RewardsD1

  beforeEach(async () => {
    raw = new DatabaseSync(':memory:')
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    const db = { run: async (q: unknown) => raw.exec(text(q)) }
    await up({ db } as never)
    await up({ db } as never)
    d1 = {
      prepare: (query) => ({
        bind: (...args) => ({
          all: async <T,>() => ({ results: raw.prepare(query).all(...(args as never[])) as T[] }),
          run: async () => raw.prepare(query).run(...(args as never[])),
        }),
      }),
    }
  })

  it('counts the same action on the same item once a day', async () => {
    expect(await recordReward(d1, event())).toEqual({ recorded: true, points: 20 })
    expect(await recordReward(d1, event())).toEqual({ recorded: false, points: 0 })
    expect(await recordReward(d1, event({ day: '2026-12-25' }))).toEqual({ recorded: true, points: 20 })
    expect(await totalPoints(d1, 1)).toBe(40)
  })

  it('counts each action on an item apart, and stores a 0 point action', async () => {
    expect(await recordReward(d1, event({ action: 'page.update', points: 0 }))).toEqual({ recorded: true, points: 0 })
    expect(await recordReward(d1, event())).toEqual({ recorded: true, points: 20 })
    expect(await recordReward(d1, event({ action: 'page.seo_fix', points: 5 }))).toEqual({ recorded: true, points: 5 })
    expect(await totalPoints(d1, 1)).toBe(25)
  })

  it('stores a first award once ever, per user', async () => {
    const first = (over: Partial<RewardEvent> = {}) => recordReward(d1, event({ action: 'first.sale', itemId: 'orders:1', points: 100, once: true, ...over }))
    expect(await first()).toEqual({ recorded: true, points: 100 })
    expect(await first({ itemId: 'orders:2', day: '2027-01-05' })).toEqual({ recorded: false, points: 0 })
    expect(await first({ userId: 2, itemId: 'orders:2' })).toEqual({ recorded: true, points: 100 })
  })

  it('stores an item once ever for once: item, on any day, but counts other items', async () => {
    const automationOn = (over: Partial<RewardEvent> = {}) => recordReward(d1, event({ action: 'automation.on', itemId: 'automations:3', points: 30, once: 'item', ...over }))
    expect(await automationOn()).toEqual({ recorded: true, points: 30 })
    expect(await automationOn({ day: '2027-01-05' })).toEqual({ recorded: false, points: 0 })
    expect(await automationOn({ itemId: 'automations:4' })).toEqual({ recorded: true, points: 30 })
    expect(await totalPoints(d1, 1)).toBe(60)
  })

  it('cuts an award to what is left of the daily cap for that action', async () => {
    const run = (n: number, day?: string) => recordReward(d1, event({ action: 'automation.run', itemId: `automation-runs:${n}`, points: 2, dailyCap: 3, ...(day ? { day } : {}) }))
    expect((await run(1)).points).toBe(2)
    expect((await run(2)).points).toBe(1)
    expect(await run(3)).toEqual({ recorded: true, points: 0 })
    expect((await run(4, '2026-12-25')).points).toBe(2)
  })

  it('keeps users apart and reports ranges and active days', async () => {
    await recordReward(d1, event({ day: '2026-12-01' }))
    await recordReward(d1, event({ day: '2026-12-20', points: 0 }))
    await recordReward(d1, event({ day: '2026-12-24' }))
    await recordReward(d1, event({ day: '2026-12-24', itemId: 'pages:13', points: 5 }))
    await recordReward(d1, event({ userId: 2 }))
    expect(await pointsBetween(d1, 1, '2026-12-18', '2026-12-24')).toBe(25)
    expect(await activeDays(d1, 1, '2026-12-18')).toEqual(['2026-12-20', '2026-12-24'])
    expect(await totalPoints(d1, 2)).toBe(20)
    expect(await totalPoints(d1, 3)).toBe(0)
  })

  it('reports the newest event id and the events recorded after one', async () => {
    expect(await lastEventId(d1, 1)).toBe(0)
    await recordReward(d1, event())
    const mark = await lastEventId(d1, 1)
    await recordReward(d1, event({ itemId: 'pages:13' }))
    await recordReward(d1, event({ userId: 2 }))
    await recordReward(d1, event({ itemId: 'pages:14', action: 'page.update', points: 5 }))
    expect(await lastEventId(d1, 1)).toBeGreaterThan(mark)
    expect(await eventsAfter(d1, 1, mark)).toEqual([
      { id: expect.any(Number), action: 'page.publish', itemId: 'pages:13', points: 20 },
      { id: expect.any(Number), action: 'page.update', itemId: 'pages:14', points: 5 },
    ])
    expect(await lastEventId(d1, 3)).toBe(0)
  })

  it('puts a total that was missed right on the next award', async () => {
    await recordReward(d1, event())
    raw.exec('DELETE FROM eg_rewards_totals')
    await recordReward(d1, event({ itemId: 'pages:13' }))
    expect(await totalPoints(d1, 1)).toBe(40)
  })

  it('refuses an event with a bad day or points', async () => {
    await expect(recordReward(d1, event({ day: '24/12/2026' }))).rejects.toThrow()
    await expect(recordReward(d1, event({ points: -5 }))).rejects.toThrow()
    await expect(recordReward(d1, event({ points: 1.5 }))).rejects.toThrow()
  })
})
