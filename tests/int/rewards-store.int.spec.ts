// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'

import { activeDays, eventsAfter, lastEventId, pointsBetween, recordReward, REWARD_EVENTS, totalPoints, type RewardEvent, type RewardsD1 } from '@/features/rewards/store'
import { buildActivitySelect, buildClearDelete, parseActivityFilter } from '@/features/security/activityQuery'

import { createOldRewardTables, moveRewards, rewardsTables } from '../helpers/rewardsTables'

const event = (over: Partial<RewardEvent> = {}): RewardEvent => ({ userId: 1, action: 'page.publish', itemId: 'pages:12', points: 20, day: '2026-12-24', ...over })

describe('rewards store', () => {
  let raw: DatabaseSync
  let d1: RewardsD1

  beforeEach(async () => {
    raw = new DatabaseSync(':memory:')
    await rewardsTables(raw)
    await moveRewards(raw)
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
    raw.exec('UPDATE eg_users SET reward_points = 0')
    await recordReward(d1, event({ itemId: 'pages:13' }))
    expect(await totalPoints(d1, 1)).toBe(40)
  })

  it('refuses an event with a bad day or points', async () => {
    await expect(recordReward(d1, event({ day: '24/12/2026' }))).rejects.toThrow()
    await expect(recordReward(d1, event({ points: -5 }))).rejects.toThrow()
    await expect(recordReward(d1, event({ points: 1.5 }))).rejects.toThrow()
  })

  it('moves the awards of a site that has the old tables, once, and drops them', async () => {
    const rows = [[1, 'page.publish', 'pages:12', 20, '2026-12-24'], [1, 'post.publish', 'posts:3', 15, '2026-12-24'], [2, 'badge.first-page', 'badge', 0, '2026-12-23']] as const
    raw.exec("INSERT INTO eg_audit_log (action, actor_id, document_id, created_at, updated_at) VALUES ('page.publish', 1, '12', '2026-12-24', '2026-12-24')")
    raw.exec("CREATE TABLE eg_engage_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL); INSERT INTO eg_engage_meta VALUES ('rewards_seen:1', '1'), ('rewards_off:1', '0'), ('rewards_goals:1', '{\"week\":\"2026-12-21\",\"after\":1}')")
    await createOldRewardTables(raw)
    for (const r of rows) raw.prepare('INSERT INTO eg_rewards_events (user_id, action, item_id, points, day, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(...r, `${r[4]}T09:00:00Z`)
    await moveRewards(raw)
    await moveRewards(raw)
    expect(await totalPoints(d1, 1)).toBe(35)
    const events = await eventsAfter(d1, 1, 0)
    expect(events.map(({ action, itemId, points }) => [action, itemId, points])).toEqual([['page.publish', 'pages:12', 20], ['post.publish', 'posts:3', 15]])
    expect(await recordReward(d1, event())).toEqual({ recorded: false, points: 0 })
    expect(raw.prepare('SELECT value FROM eg_engage_meta ORDER BY key').all().map((r) => r.value)).toEqual([`{"week":"2026-12-21","after":${events[0]!.id}}`, '0', String(events[0]!.id)])
    expect(raw.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'eg_rewards%'").all()).toEqual([])
  })

  it('survives clearing the activity log and is not listed there', async () => {
    await recordReward(d1, event())
    raw.exec("INSERT INTO eg_audit_log (action, actor_id, created_at, updated_at) VALUES ('login.success', 1, '2026-12-24', '2026-12-24')")
    const list = buildActivitySelect(parseActivityFilter({}))
    expect(raw.prepare(list.sql).all(...(list.binds as never[])).map((r) => r.action)).toEqual(['login.success'])
    const clear = buildClearDelete({ mode: 'all' })
    raw.prepare(clear.sql).run(...(clear.binds as never[]))
    expect(raw.prepare('SELECT action FROM eg_audit_log').all().map((r) => r.action)).toEqual(['reward.page.publish'])
  })

  it('reads one person through the index', () => {
    const plan = raw.prepare(`EXPLAIN QUERY PLAN SELECT points FROM ${REWARD_EVENTS} WHERE user_id = 1 AND day >= '2026-12-18'`).all()
    expect(JSON.stringify(plan)).toContain('eg_audit_log_reward_once_idx (actor_id=? AND reward_day>?)')
  })
})
