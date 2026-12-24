// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'

import { flowStats, listItems, setItemEnabled, type ListDeps } from '@/features/automations/list'

const NOW = new Date('2026-12-24T12:00:00Z')

/** Only some tables exist, as on a site that never switched the other features on. */
function deps() {
  const raw = new DatabaseSync(':memory:')
  raw.exec(`CREATE TABLE eg_notification_rules (id INTEGER PRIMARY KEY, name TEXT, event TEXT, channel TEXT, recipient TEXT, custom_to TEXT, subject TEXT, body TEXT, enabled INTEGER, updated_at TEXT);
    INSERT INTO eg_notification_rules VALUES (1, 'New order', 'order.paid', 'email', 'customer', '', 's', 'b', 1, '');
    CREATE TABLE eg_automation_runs (automation_id INTEGER, status TEXT, started_at TEXT);
    INSERT INTO eg_automation_runs VALUES (7, 'done', '2026-12-01T00:00:00Z'), (7, 'failed', '2026-12-23T00:00:00Z'), (7, 'done', '2026-12-24T00:00:00Z');`)
  const d1 = { prepare: (sql: string) => ({ bind: (...args: unknown[]) => ({ all: async <T,>() => ({ results: raw.prepare(sql).all(...(args as never[])) as T[] }), run: async () => raw.prepare(sql).run(...(args as never[])) }) }) }
  const engine = { find: async () => ({ docs: [{ id: 3, name: 'Posts check', collection: 'posts', active: false }] }), update: async () => ({}) }
  return { d1, engine, user: { id: 1 }, now: NOW } as ListDeps
}

describe('the one Automate list', () => {
  it('lists every kind it can read and skips the ones with no table', async () => {
    const items = await listItems(deps())
    expect(items.find((i) => i.key === 'notification:1')).toMatchObject({ enabled: true, sentence: expect.stringContaining('email the customer') })
    expect(items.find((i) => i.key === 'approval:3')).toMatchObject({ enabled: false })
    expect(items.some((i) => i.key.startsWith('job:'))).toBe(true)
    expect(items.some((i) => i.key.startsWith('webhook:'))).toBe(false)
  })

  it('switches an item off, and refuses unknown or locked ones', async () => {
    const d = deps()
    expect(await setItemEnabled(d, 'notification:1', false)).toBe(true)
    expect((await listItems(d)).find((i) => i.key === 'notification:1')?.enabled).toBe(false)
    expect(await setItemEnabled(d, 'notification:99', true)).toBe(false)
    expect(await setItemEnabled(d, 'job:schedules', false)).toBe(false)
    expect(await setItemEnabled(d, 'nothing:1', true)).toBe(false)
  })

  it('counts last run, this week and failures for automations', async () => {
    expect((await flowStats(deps())).get('7')).toEqual({ lastRun: '2026-12-24T00:00:00Z', runsThisWeek: 2, failures: 1 })
  })
})
