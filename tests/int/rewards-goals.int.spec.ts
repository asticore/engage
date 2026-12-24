// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { deleteAutomation, listAutomations, setEnabled } from '@/features/automations/store'
import { setOwnRewards } from '@/features/rewards/gate'
import { GOAL_KEYS, parseGoalWeek, pickGoals, updateGoals, type GoalWeek } from '@/features/rewards/goals'
import { loadGoals } from '@/features/rewards/goalStore'
import { recordReward, type RewardsD1 } from '@/features/rewards/store'
import type { ScoreGap, ScorePart, SiteScore } from '@/features/siteScore/model'
import { up as upAutomations } from '@/migrations/20270417_100000_automations'

import { rewardsTables } from '../helpers/rewardsTables'

const db = vi.hoisted(() => ({ current: null as unknown, score: null as unknown }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => db.current }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'Pacific/Auckland' }) }))
vi.mock('@/features/taskboard/homeTasks', () => ({
  firstAdminId: async (): Promise<number> => 1,
  addHomeTask: async (_d1: unknown, task: { key: string }): Promise<void> => void (tasks.has(task.key) || tasks.set(task.key, false)),
  getTaskByKey: async (_d1: unknown, key: string): Promise<{ id: string }> => ({ id: key }),
  setTaskDone: async (_d1: unknown, id: string): Promise<void> => void tasks.set(id, true),
}))
vi.mock('@/features/siteScore/store', () => ({ loadSiteScore: async () => db.score }))

const tasks = vi.hoisted(() => new Map<string, boolean>())
const gap = (key: ScorePart, lost: number, count: number): ScoreGap => ({ key, lost, count, path: `/${key}` })
const scoreOf = (gaps: ScoreGap[], good: ScorePart[] = []): SiteScore => ({ score: 50, gaps, good, measuredAt: '', history: [] })
const admin = { isAdmin: true, can: () => true }
const editor = { isAdmin: false, can: () => true }
const keys = (goals: { key: string }[] | null) => goals?.map((goal) => goal.key)

describe('picking goals', () => {
  const score = scoreOf([gap('security', 20, 3), gap('alt', 10, 12), gap('links', 8, 1), gap('seo', 5, 2)])

  it('takes the three largest gaps, never more than what is open', () => {
    expect(pickGoals(score, admin, null)).toEqual([
      { key: 'security', path: '/security', target: 1, open: 3, done: 0 },
      { key: 'alt', path: '/alt', target: 5, open: 12, done: 0 },
      { key: 'links', path: '/links', target: 1, open: 1, done: 0 },
    ])
  })
  it('gives people only what they can do, and fills up with publishing', () => {
    expect(keys(pickGoals(score, editor, null))).toEqual(['alt', 'seo', 'post'])
    expect(keys(pickGoals(null, editor, null))).toEqual(['post', 'update', 'page'])
    expect(keys(pickGoals(scoreOf([gap('freshness', 9, 4)]), editor, null))).toEqual(['freshness', 'post', 'page'])
    expect(pickGoals(score, { isAdmin: false, can: () => false }, null)).toEqual([])
  })
  it('puts a goal left open last week behind the others', () => {
    const last: GoalWeek = { week: '2026-12-14', after: 0, goals: [{ key: 'security', path: '', target: 1, open: 3, done: 0 }, { key: 'alt', path: '', target: 5, open: 20, done: 5 }] }
    expect(keys(pickGoals(score, admin, last))).toEqual(['alt', 'links', 'seo'])
  })
})

describe('progress', () => {
  const week: GoalWeek = { week: '2026-12-21', after: 0, goals: [{ key: 'alt', path: '', target: 5, open: 12, done: 2 }, { key: 'security', path: '', target: 1, open: 1, done: 0 }] }

  it('counts own work or a smaller gap, whichever is more', () => {
    expect(updateGoals(week, new Map([['alt.fix', 3]]), scoreOf([gap('alt', 5, 8)], ['security'])).goals.map((goal) => goal.done)).toEqual([4, 1])
    expect(updateGoals(week, new Map([['alt.fix', 9]]), null).goals.map((goal) => goal.done)).toEqual([5, 0])
  })
  it('never goes down, and a part that is not measured counts for nothing', () => {
    expect(updateGoals(week, new Map(), scoreOf([gap('alt', 20, 40), gap('security', 15, 0)]))).toBe(week)
    expect(updateGoals(week, new Map(), scoreOf([], ['alt'])).goals.map((goal) => goal.done)).toEqual([5, 0])
  })
  it('ignores saved goals it cannot use', () => {
    expect(parseGoalWeek('{')).toBeNull()
    expect(parseGoalWeek(JSON.stringify({ ...week, goals: [{ key: 'gone' }] }))).toBeNull()
    expect(parseGoalWeek(JSON.stringify(week))).toEqual(week)
  })
})

describe('goal store', () => {
  const user = { id: 7, roles: ['editor'] }
  const can = () => true
  const act = (action: string, itemId: string) => recordReward(db.current as RewardsD1, { userId: 7, action, itemId, points: 5, day: '2026-12-22' })
  const load = () => loadGoals({ ...user }, false, can)

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-22T00:00:00Z'))
    const raw = new DatabaseSync(':memory:')
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    const migrate = { db: { run: async (q: unknown) => raw.exec(text(q)) } } as never
    await rewardsTables(raw)
    await upAutomations(migrate)
    // The homepage task tables are stubbed; only the archive step writes to them directly.
    raw.exec('CREATE TABLE IF NOT EXISTS eg_engage_meta (key text PRIMARY KEY, value text)')
    raw.exec('CREATE TABLE eg_task_cards (id integer primary key, task_key text, archived_at text)')
    tasks.clear()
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
    db.score = scoreOf([gap('alt', 10, 12)])
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the goals for the week, counts only later work, and picks new ones on Monday', async () => {
    await act('post.publish', 'posts:1')
    expect((await load())?.map((goal) => [goal.key, goal.done])).toEqual([['alt', 0], ['post', 0], ['update', 0]])
    await act('alt.fix', 'media:1')
    await act('alt.fix', 'media:2')
    await act('post.publish', 'posts:2')
    db.score = null
    expect((await load())?.map((goal) => [goal.key, goal.done])).toEqual([['alt', 2], ['post', 1], ['update', 0]])
    // Sunday 27 December 12:00 UTC is already Monday in Auckland.
    vi.setSystemTime(new Date('2026-12-27T12:00:00Z'))
    expect((await load())?.map((goal) => [goal.key, goal.done])).toEqual([['post', 0], ['update', 0], ['page', 0]])
  })
  it('adds each goal as an automation that is on, and each picked goal as a task', async () => {
    await load()
    const automations = await listAutomations(db.current as never)
    expect(automations).toHaveLength(GOAL_KEYS.length)
    expect(automations.every((a) => a.enabled && a.createdBy === 1 && a.nextRunAt)).toBe(true)
    expect([...tasks.keys()]).toEqual(['goal:7:2026-12-21:alt', 'goal:7:2026-12-21:post', 'goal:7:2026-12-21:update'])
    await act('post.publish', 'posts:2')
    await load()
    expect(tasks.get('goal:7:2026-12-21:post')).toBe(true)
  })
  it('does not offer a goal whose automation is off, and never adds a deleted one again', async () => {
    await load()
    const byGoal = async (goal: string) => (await listAutomations(db.current as never)).find((a) => a.steps[0].type === 'weekly_goal' && a.steps[0].goal === goal)!
    await setEnabled(db.current as never, (await byGoal('post')).id, false, null, '2026-12-22T00:00:00Z')
    expect(keys(await load())).toEqual(['alt', 'update'])
    await deleteAutomation(db.current as never, (await byGoal('update')).id)
    expect(keys(await load())).toEqual(['alt'])
    expect(await listAutomations(db.current as never)).toHaveLength(GOAL_KEYS.length - 1)
  })
  it('gives nothing when the layer is off for the person', async () => {
    await setOwnRewards(7, false)
    expect(await load()).toBeNull()
    expect(await loadGoals({ id: 8, roles: ['viewer'] }, false, can)).toBeNull()
  })
})
