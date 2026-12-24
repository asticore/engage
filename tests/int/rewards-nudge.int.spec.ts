// @vitest-environment node
// 63z: the weekly note "Your site this week": who gets it, never twice, and the stop link.
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { buildNudge, nudgeEmail } from '@/features/rewards/nudge'
import { signStopToken, verifyStopToken } from '@/features/rewards/nudgeSend'
import { claimNudge, peopleToNudge, readNudgeChoice, saveNudgeChoice } from '@/features/rewards/nudgeStore'
import { renderEmailHtml } from '@/features/email/design/render'
import { renderEmailText } from '@/features/email/design/renderText'
import { brandFrom } from '@/features/email/design/brand'

import { up as upAutomations } from '@/migrations/20270417_100000_automations'
import { listAutomations } from '@/features/automations/store'
import { ensureNoteAutomation } from '@/features/rewards/noteAutomation'
import { translateWith } from '@/features/uiStrings'

const t = (key: Parameters<typeof translateWith>[1], vars?: Record<string, string | number>) => translateWith({}, key, vars)
const streak = { weeks: 3, longest: 3, status: 'open' as const, pauseFree: true }
const step = { title: 'Add alt text [x](https://bad.example)', description: '', href: '/media' }

vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'Australia/Brisbane' }) }))

describe('weekly note words', () => {
  it('says the streak, the score change and one step, and nothing when there is nothing', () => {
    const nudge = buildNudge({ streak, score: { now: 80, before: 74 }, step }, t)!
    expect(nudge.lines).toHaveLength(2)
    expect(nudge.lines[1]).toBe('Site score: 80, up 6 since last week')
    expect(buildNudge({ streak: null, score: { now: 80, before: null }, step: null }, t)).toBeNull()
  })

  it('adds last week’s recap as a line', () => {
    const nudge = buildNudge({ streak, score: null, step, recap: { points: 40, badges: 1 } }, t)!
    expect(nudge.lines).toContain('You earned 40 points. New badges: 1.')
  })

  it('keeps task text from becoming a link and carries the stop link', () => {
    const nudge = buildNudge({ streak, score: null, step }, t)!
    const { blocks, vars } = nudgeEmail(nudge, { step: 'https://site.example/admin/media', stop: 'https://site.example/stop' }, t)
    const brand = brandFrom({})
    const html = renderEmailHtml(blocks, brand, { vars })
    expect(html).not.toContain('href="https://bad.example"')
    expect(html).toContain('href="https://site.example/stop"')
    expect(renderEmailText(blocks, brand, vars)).toContain('https://site.example/stop')
  })

  it('accepts only its own stop token', async () => {
    const token = await signStopToken('secret', 7)
    expect(await verifyStopToken('secret', token)).toBe(7)
    expect(await verifyStopToken('secret', token.replace(/^7/, '8'))).toBeNull()
    expect(await verifyStopToken('other', token)).toBeNull()
  })
})

describe('weekly note store', () => {
  let db: D1Database

  beforeEach(() => {
    const raw = new DatabaseSync(':memory:')
    raw.exec(`CREATE TABLE eg_users (id INTEGER PRIMARY KEY, custom_role_id INTEGER);
      CREATE TABLE eg_users_roles (parent_id INTEGER, value TEXT);
      CREATE TABLE eg_roles (id INTEGER PRIMARY KEY, slug TEXT);
      INSERT INTO eg_users VALUES (1, NULL), (2, NULL), (3, 5), (4, NULL);
      INSERT INTO eg_users_roles VALUES (1, 'admin'), (2, 'customer'), (4, 'editor');
      INSERT INTO eg_roles VALUES (5, 'writer');`)
    const statement = (query: string, args: never[] = []) => ({
      bind: (...next: never[]) => statement(query, next),
      all: async () => ({ results: raw.prepare(query).all(...args) }),
      first: async () => raw.prepare(query).get(...args) ?? null,
      run: async () => raw.prepare(query).run(...args),
    })
    db = { raw, exec: async (q: string) => raw.exec(q), prepare: (q: string) => statement(q) } as unknown as D1Database
  })
  afterEach(() => vi.useRealTimers())

  it('picks people with an allowed role who did not stop it, once a week', async () => {
    await saveNudgeChoice(db, 4, 'off')
    const roles = ['admin', 'editor', 'writer']
    expect((await peopleToNudge(db, roles, '2026-12-21', 50)).map((p) => p.id)).toEqual([1, 3])
    expect(await claimNudge(db, 1, '2026-12-21')).toBe(true)
    expect(await claimNudge(db, 1, '2026-12-21')).toBe(false)
    expect((await peopleToNudge(db, roles, '2026-12-21', 50)).map((p) => p.id)).toEqual([3])
    expect(await claimNudge(db, 1, '2026-12-28')).toBe(true)
    expect(await readNudgeChoice(db, 4)).toBe('off')
  })

  it('adds the built-in automation once, switched on', async () => {
    const raw = (db as unknown as { raw: DatabaseSync }).raw
    const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
    await upAutomations({ db: { run: async (q: unknown) => raw.exec(text(q)) } } as never)
    raw.exec('CREATE TABLE eg_engage_meta (key text PRIMARY KEY, value text)')
    await ensureNoteAutomation(db as never)
    await ensureNoteAutomation(db as never)
    expect((await listAutomations(db as never)).map((a) => [a.enabled, a.steps[0]!.type])).toEqual([[true, 'weekly_note']])
  })
})
