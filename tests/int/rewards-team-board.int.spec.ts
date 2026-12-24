// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { saveRewardsSettings, setOwnRewards } from '@/features/rewards/gate'
import { loadTeamBoard, rankBoard } from '@/features/rewards/teamBoard'
import { up } from '@/migrations/20270418_100000_rewards_events'

const db = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => db.current }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'UTC' }) }))

// Thursday 24 December 2026. This week started on Monday 21 December.
const NOW = '2026-12-24T12:00:00Z'
const ON = { on: true, roles: ['admin', 'editor'], board: true }

let raw: DatabaseSync
let counter = 0

/** A person. Custom role ids point at `eg_roles`. */
const person = (id: number, name: string | null, email: string, roles: string[], customRoleId: number | null = null): void => {
  raw.prepare('INSERT INTO eg_users (id, email, display_name, custom_role_id) VALUES (?, ?, ?, ?)').run(id, email, name, customRoleId)
  for (const role of roles) raw.prepare('INSERT INTO eg_users_roles (parent_id, value) VALUES (?, ?)').run(id, role)
}

/** One event. Each gets its own item, so the once-a-day rule never drops it. */
const event = (userId: number, action: string, day: string, points = 5): void => {
  counter += 1
  raw.prepare('INSERT INTO eg_rewards_events (user_id, action, item_id, points, day, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(userId, action, `${action}:${counter}`, points, day, `${day}T09:00:00Z`)
}

const board = (viewer: { id: number; roles: string[]; customRole?: unknown; customRoleSlug?: string }) => loadTeamBoard(viewer as never)
const logText = (): string | undefined => (raw.prepare("SELECT value FROM eg_engage_meta WHERE key = 'rewards_settings_log'").get() as { value: string } | undefined)?.value

describe('team board', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(NOW))
    counter = 0
    raw = new DatabaseSync(':memory:')
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    await up({ db: { run: async (q: unknown) => raw.exec(text(q)) } } as never)
    raw.exec('CREATE TABLE eg_users (id INTEGER PRIMARY KEY, email TEXT, display_name TEXT, custom_role_id INTEGER)')
    raw.exec('CREATE TABLE eg_users_roles (parent_id INTEGER NOT NULL, value TEXT NOT NULL)')
    raw.exec('CREATE TABLE eg_roles (id INTEGER PRIMARY KEY, slug TEXT NOT NULL)')
    raw.exec('CREATE TABLE eg_engage_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    raw.exec("INSERT INTO eg_roles (id, slug) VALUES (5, 'writer'), (6, 'reviewer')")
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

  it('is null by default, when the board is off', async () => {
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, 'Ben', 'ben@example.com', ['editor'])
    event(1, 'page.publish', '2026-12-22', 20)
    event(2, 'page.publish', '2026-12-22', 20)
    expect(await board({ id: 1, roles: ['editor'] })).toBeNull()
  })

  it('is null with only one participant', async () => {
    await saveRewardsSettings(ON)
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, 'Vic', 'vic@example.com', ['viewer'])
    event(1, 'page.publish', '2026-12-22', 20)
    expect(await board({ id: 1, roles: ['editor'] })).toBeNull()
  })

  it('ranks by published plus improved, shares places on a tie, and leaves out people with nothing', async () => {
    await saveRewardsSettings(ON)
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, 'Ben', 'ben@example.com', ['editor'])
    person(3, 'Cy', 'cy@example.com', ['editor'])
    person(4, 'Dee', 'dee@example.com', ['editor'])
    event(1, 'page.publish', '2026-12-21', 20)
    event(1, 'post.publish', '2026-12-22', 15)
    event(1, 'page.update', '2026-12-23', 5)
    event(2, 'product.add', '2026-12-22', 10)
    event(2, 'seo.fix', '2026-12-22', 5)
    event(2, 'alt.fix', '2026-12-23', 5)
    event(3, 'link.fix', '2026-12-23', 10)
    expect(await board({ id: 1, roles: ['editor'] })).toEqual([
      { id: 1, name: 'Ann', published: 2, improved: 1, place: 1 },
      { id: 2, name: 'Ben', published: 1, improved: 2, place: 1 },
      { id: 3, name: 'Cy', published: 0, improved: 1, place: 3 },
    ])
  })

  it('counts only this week, only the publishing and improving actions, and only events worth points', async () => {
    await saveRewardsSettings(ON)
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, 'Ben', 'ben@example.com', ['editor'])
    event(1, 'page.publish', '2026-12-14', 20)
    event(1, 'page.publish', '2026-12-22', 20)
    event(2, 'automation.run', '2026-12-22', 1)
    event(2, 'comment.reply', '2026-12-22', 5)
    event(2, 'seo.fix', '2026-12-22', 0)
    expect(await board({ id: 1, roles: ['editor'] })).toEqual([{ id: 1, name: 'Ann', published: 1, improved: 0, place: 1 }])
  })

  it('never lists the viewer, customers, people who opted out, or a custom role that is not on the list', async () => {
    await saveRewardsSettings({ on: true, roles: ['admin', 'editor', 'reviewer'], board: true })
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, 'Ben', 'ben@example.com', ['editor'])
    person(3, 'Vic', 'vic@example.com', ['viewer'])
    person(4, 'Cora', 'cora@example.com', ['customer'])
    person(5, 'Oscar', 'oscar@example.com', ['editor'])
    person(6, 'Wes', 'wes@example.com', [], 5)
    person(7, 'Rita', 'rita@example.com', [], 6)
    await setOwnRewards(5, false)
    event(3, 'page.publish', '2026-12-22', 20)
    event(4, 'page.publish', '2026-12-22', 20)
    event(5, 'page.publish', '2026-12-22', 20)
    event(6, 'page.publish', '2026-12-22', 20)
    event(7, 'page.publish', '2026-12-22', 20)
    event(1, 'page.publish', '2026-12-22', 20)
    event(2, 'page.publish', '2026-12-22', 10)
    const rows = await board({ id: 1, roles: ['editor'] })
    const ids = (rows ?? []).map((row) => row.id)
    expect(ids).toEqual([1, 2, 7])
    expect(ids).not.toContain(3)
    expect(ids).not.toContain(4)
    expect(ids).not.toContain(5)
    expect(ids).not.toContain(6)
    expect(rows).toEqual([
      { id: 1, name: 'Ann', published: 1, improved: 0, place: 1 },
      { id: 2, name: 'Ben', published: 1, improved: 0, place: 1 },
      { id: 7, name: 'Rita', published: 1, improved: 0, place: 1 },
    ])
  })

  it('gives no board to someone who has opted out, even when others take part', async () => {
    await saveRewardsSettings(ON)
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, 'Ben', 'ben@example.com', ['editor'])
    event(1, 'page.publish', '2026-12-22', 20)
    event(2, 'page.publish', '2026-12-22', 20)
    person(3, 'Cy', 'cy@example.com', ['editor'])
    event(3, 'page.publish', '2026-12-22', 20)
    await setOwnRewards(1, false)
    expect(await board({ id: 1, roles: ['editor'] })).toBeNull()
    expect(await board({ id: 2, roles: ['editor'] })).toEqual([
      { id: 2, name: 'Ben', published: 1, improved: 0, place: 1 },
      { id: 3, name: 'Cy', published: 1, improved: 0, place: 1 },
    ])
  })

  it('falls back to the part of the email before @, never the full address', async () => {
    await saveRewardsSettings(ON)
    person(1, 'Ann', 'ann@example.com', ['editor'])
    person(2, null, 'pat.lee@example.com', ['editor'])
    person(3, '  ', 'sam@example.com', ['editor'])
    event(1, 'page.publish', '2026-12-22', 20)
    event(2, 'page.publish', '2026-12-22', 10)
    event(3, 'page.update', '2026-12-22', 5)
    const rows = await board({ id: 1, roles: ['editor'] })
    expect(rows).toEqual([
      { id: 1, name: 'Ann', published: 1, improved: 0, place: 1 },
      { id: 2, name: 'pat.lee', published: 1, improved: 0, place: 1 },
      { id: 3, name: 'sam', published: 0, improved: 1, place: 1 },
    ])
    expect(JSON.stringify(rows)).not.toContain('@')
  })

  it('switching only the board adds no rewards_settings_log entry', async () => {
    await saveRewardsSettings({ on: true, roles: ['admin'], board: false })
    const before = logText()
    expect(before).toBeDefined()
    await saveRewardsSettings({ on: true, roles: ['admin'], board: true })
    expect(logText()).toBe(before)
    await saveRewardsSettings({ on: true, roles: ['admin', 'editor'], board: true })
    expect(logText()).not.toBe(before)
  })

  it('ranks a list directly with shared places', () => {
    expect(
      rankBoard([
        { id: 2, name: 'Ben', published: 0, improved: 0 },
        { id: 1, name: 'Ann', published: 1, improved: 1 },
        { id: 3, name: 'Cy', published: 2, improved: 0 },
      ]),
    ).toEqual([
      { id: 1, name: 'Ann', published: 1, improved: 1, place: 1 },
      { id: 3, name: 'Cy', published: 2, improved: 0, place: 1 },
    ])
  })
})
