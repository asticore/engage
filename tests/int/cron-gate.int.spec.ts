// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { GATES, checkGates, combine, type GateDb } from '@/features/cron/gate'

type Answer = Record<string, unknown> | null | Error

/** Fake D1: the first answer whose key appears in the SQL is returned (or thrown). */
const fakeDb = (answers: Record<string, Answer>): GateDb => ({
  prepare(sql: string) {
    return {
      bind() {
        return {
          async first<T>() {
            const key = Object.keys(answers).find((k) => sql.includes(k))
            const answer = key ? answers[key] : null
            if (answer instanceof Error) throw answer
            return answer as T | null
          },
        }
      },
    }
  },
})

const NOW = new Date('2026-12-05T12:30:00Z')
const HOURLY = new Date('2026-12-05T13:02:00Z')
const row = { x: 1 }
const noTable = (t: string) => new Error(`D1_ERROR: no such table: ${t}`)

describe('combine', () => {
  it('lets work win, then unknown, otherwise idle', () => {
    expect(combine(['idle', 'idle'])).toBe('idle')
    expect(combine(['idle', 'unknown'])).toBe('unknown')
    expect(combine(['unknown', 'work', 'idle'])).toBe('work')
  })
})

describe('schedules gate', () => {
  const quiet: Record<string, Answer> = { eg_scheduled_publishes: null, eg_releases: null, eg_approval_workflows: null }
  it('is idle only when no publish, release or overdue-review work exists', async () => {
    expect(await GATES.schedules(fakeDb(quiet), NOW)).toBe('idle')
  })
  it('has work for a due publish, a due release, or an active workflow with a due-days limit', async () => {
    expect(await GATES.schedules(fakeDb({ ...quiet, eg_scheduled_publishes: row }), NOW)).toBe('work')
    expect(await GATES.schedules(fakeDb({ ...quiet, eg_releases: row }), NOW)).toBe('work')
    expect(await GATES.schedules(fakeDb({ ...quiet, eg_approval_workflows: row }), NOW)).toBe('work')
  })
  it('treats a releases table that was never created as idle, but any other failure as unknown', async () => {
    expect(await GATES.schedules(fakeDb({ ...quiet, eg_releases: noTable('eg_releases') }), NOW)).toBe('idle')
    expect(await GATES.schedules(fakeDb({ ...quiet, eg_releases: new Error('D1 is down') }), NOW)).toBe('unknown')
    expect(await GATES.schedules(fakeDb({ ...quiet, eg_scheduled_publishes: noTable('eg_scheduled_publishes') }), NOW)).toBe('unknown')
  })
})

describe('webhook-deliveries gate', () => {
  it('is idle with nothing pending and due, and runs on the hourly tick for the log trim', async () => {
    expect(await GATES['webhook-deliveries'](fakeDb({ eg_webhook_deliveries: null }), NOW)).toBe('idle')
    expect(await GATES['webhook-deliveries'](fakeDb({ eg_webhook_deliveries: row }), NOW)).toBe('work')
    expect(await GATES['webhook-deliveries'](fakeDb({ eg_webhook_deliveries: null }), HOURLY)).toBe('work')
    expect(await GATES['webhook-deliveries'](fakeDb({ eg_webhook_deliveries: new Error('x') }), NOW)).toBe('unknown')
  })
})

describe('gcal-sync gate', () => {
  const cfg = (o: Record<string, unknown>) => fakeDb({ eg_gcal_config: { enabled: 1, last_run_at: '2026-12-05T12:00:00Z', interval_min: 15, ...o } })
  it('is idle when off, never configured, or inside the interval', async () => {
    expect(await GATES['gcal-sync'](cfg({ enabled: 0 }), NOW)).toBe('idle')
    expect(await GATES['gcal-sync'](fakeDb({ eg_gcal_config: null }), NOW)).toBe('idle')
    expect(await GATES['gcal-sync'](fakeDb({ eg_gcal_config: noTable('eg_gcal_config') }), NOW)).toBe('idle')
    expect(await GATES['gcal-sync'](cfg({ last_run_at: '2026-12-05T12:20:00Z' }), NOW)).toBe('idle')
  })
  it('has work when never run or the interval (less 30 s) has passed, and unknown on bad data', async () => {
    expect(await GATES['gcal-sync'](cfg({ last_run_at: null }), NOW)).toBe('work')
    expect(await GATES['gcal-sync'](cfg({ last_run_at: '2026-12-05T12:15:30Z' }), NOW)).toBe('work')
    expect(await GATES['gcal-sync'](cfg({ last_run_at: 'garbage' }), NOW)).toBe('unknown')
    expect(await GATES['gcal-sync'](fakeDb({ eg_gcal_config: new Error('boom') }), NOW)).toBe('unknown')
  })
})

describe('pagespeed gate', () => {
  it('is idle with an empty queue and has work (or clean-up) with any row', async () => {
    expect(await GATES.pagespeed(fakeDb({ eg_pagespeed_queue: null }), NOW)).toBe('idle')
    expect(await GATES.pagespeed(fakeDb({ eg_pagespeed_queue: row }), NOW)).toBe('work')
    expect(await GATES.pagespeed(fakeDb({ eg_pagespeed_queue: noTable('eg_pagespeed_queue') }), NOW)).toBe('unknown')
  })
})

describe('webhooks-retry, gift-cards and error-alert gates', () => {
  const cases: [string, string][] = [
    ['webhooks-retry', 'eg_form_submissions'],
    ['gift-cards', 'eg_gift_cards'],
    ['error-alert', 'eg_error_log'],
  ]
  for (const [job, table] of cases) {
    it(`${job}: idle with no row or no table, work with a row, unknown on other errors`, async () => {
      expect(await GATES[job](fakeDb({ [table]: null }), NOW)).toBe('idle')
      expect(await GATES[job](fakeDb({ [table]: row }), NOW)).toBe('work')
      expect(await GATES[job](fakeDb({ [table]: noTable(table) }), NOW)).toBe('idle')
      expect(await GATES[job](fakeDb({ [table]: new Error('boom') }), NOW)).toBe('unknown')
    })
  }
})

describe('abandoned-carts gate', () => {
  it('is idle only when all four parts are quiet', async () => {
    const quiet: Record<string, Answer> = { eg_carts: null, eg_stock_reservations: null, eg_stock_subscriptions: null }
    expect(await GATES['abandoned-carts'](fakeDb(quiet), NOW)).toBe('idle')
    expect(await GATES['abandoned-carts'](fakeDb({ ...quiet, eg_carts: row }), NOW)).toBe('work')
    expect(await GATES['abandoned-carts'](fakeDb({ ...quiet, eg_stock_reservations: row }), NOW)).toBe('work')
    expect(await GATES['abandoned-carts'](fakeDb({ ...quiet, eg_stock_subscriptions: row }), NOW)).toBe('work')
    expect(await GATES['abandoned-carts'](fakeDb({ ...quiet, eg_stock_subscriptions: new Error('boom') }), NOW)).toBe('unknown')
  })
})

describe('seo-crawl gate', () => {
  const g = (config: Answer, runs: Answer) => GATES['seo-crawl'](fakeDb({ eg_seo_crawl_config: config, eg_seo_crawl_runs: runs }), NOW)
  it('is idle when the schedule is off or missing and no crawl runs', async () => {
    expect(await g(null, null)).toBe('idle')
    expect(await g({ schedule: 'off' }, { status: 'done', started_at: '2026-12-01T00:00:00Z' })).toBe('idle')
    expect(await g(noTable('eg_seo_crawl_config'), noTable('eg_seo_crawl_runs'))).toBe('idle')
  })
  it('works on a running crawl or a due schedule, idle when not yet due', async () => {
    expect(await g({ schedule: 'off' }, { status: 'running', started_at: '2026-12-05T12:00:00Z' })).toBe('work')
    expect(await g({ schedule: 'daily' }, null)).toBe('work')
    expect(await g({ schedule: 'daily' }, { status: 'done', started_at: '2026-12-04T10:00:00Z' })).toBe('work')
    expect(await g({ schedule: 'daily' }, { status: 'done', started_at: '2026-12-05T10:00:00Z' })).toBe('idle')
    expect(await g({ schedule: 'weekly' }, { status: 'done', started_at: '2026-12-01T00:00:00Z' })).toBe('idle')
  })
  it('is unknown on other errors', async () => {
    expect(await g(new Error('boom'), null)).toBe('unknown')
  })
})

describe('scheduled-emails gate', () => {
  const quiet: Record<string, Answer> = { eg_events: null, eg_bookings: null, eg_quote_requests: null }
  it('is idle only when every part is quiet, and always runs in the first minutes of the hour', async () => {
    expect(await GATES['scheduled-emails'](fakeDb(quiet), NOW)).toBe('idle')
    expect(await GATES['scheduled-emails'](fakeDb(quiet), HOURLY)).toBe('work')
    for (const t of ['eg_events', 'eg_bookings', 'eg_quote_requests']) {
      expect(await GATES['scheduled-emails'](fakeDb({ ...quiet, [t]: row }), NOW)).toBe('work')
      expect(await GATES['scheduled-emails'](fakeDb({ ...quiet, [t]: noTable(t) }), NOW)).toBe('idle')
      expect(await GATES['scheduled-emails'](fakeDb({ ...quiet, [t]: new Error('boom') }), NOW)).toBe('unknown')
    }
  })
})

describe('hourly job gates', () => {
  it('taskboard-due: idle with no card due by tomorrow, work with one, unknown on errors', async () => {
    expect(await GATES['taskboard-due'](fakeDb({ eg_task_cards: null }), NOW)).toBe('idle')
    expect(await GATES['taskboard-due'](fakeDb({ eg_task_cards: row }), NOW)).toBe('work')
    expect(await GATES['taskboard-due'](fakeDb({ eg_task_cards: new Error('boom') }), NOW)).toBe('unknown')
  })
  it('affiliate-payable: idle with no payable commission, work with one, unknown on errors', async () => {
    expect(await GATES['affiliate-payable'](fakeDb({ eg_affiliate_commissions: null }), NOW)).toBe('idle')
    expect(await GATES['affiliate-payable'](fakeDb({ eg_affiliate_commissions: row }), NOW)).toBe('work')
    expect(await GATES['affiliate-payable'](fakeDb({ eg_affiliate_commissions: new Error('boom') }), NOW)).toBe('unknown')
  })
  it('client-reports: idle with no due report, work with one, unknown on errors', async () => {
    expect(await GATES['client-reports'](fakeDb({ eg_client_reports: null }), NOW)).toBe('idle')
    expect(await GATES['client-reports'](fakeDb({ eg_client_reports: row }), NOW)).toBe('work')
    expect(await GATES['client-reports'](fakeDb({ eg_client_reports: new Error('boom') }), NOW)).toBe('unknown')
  })
  it('display-rates: idle when no automatic rate is stale or for another currency, work otherwise', async () => {
    expect(await GATES['display-rates'](fakeDb({ eg_shop_display_currencies: null }), NOW)).toBe('idle')
    expect(await GATES['display-rates'](fakeDb({ eg_shop_display_currencies: row }), NOW)).toBe('work')
    expect(await GATES['display-rates'](fakeDb({ eg_shop_display_currencies: new Error('boom') }), NOW)).toBe('unknown')
  })
  it('demo-reset: idle when off, missing or not yet due; work when due; unknown on other errors and unknown schedules', async () => {
    const demo = (o: Record<string, unknown>) => fakeDb({ eg_demo_settings: { reset_every: 'off', last_reset_at: null, ...o } })
    expect(await GATES['demo-reset'](fakeDb({ eg_demo_settings: null }), NOW)).toBe('idle')
    expect(await GATES['demo-reset'](demo({}), NOW)).toBe('idle')
    expect(await GATES['demo-reset'](demo({ reset_every: 'daily', last_reset_at: '2026-12-04T12:00:00Z' }), NOW)).toBe('work')
    expect(await GATES['demo-reset'](demo({ reset_every: 'daily', last_reset_at: '2026-12-05T10:00:00Z' }), NOW)).toBe('idle')
    expect(await GATES['demo-reset'](demo({ reset_every: 'hourly', last_reset_at: '2026-12-05T11:00:00Z' }), NOW)).toBe('work')
    expect(await GATES['demo-reset'](demo({ reset_every: 'hourly', last_reset_at: '2026-12-05T12:20:00Z' }), NOW)).toBe('idle')
    expect(await GATES['demo-reset'](demo({ reset_every: 'hourly', last_reset_at: null }), NOW)).toBe('work')
    expect(await GATES['demo-reset'](demo({ reset_every: 'monthly' }), NOW)).toBe('unknown')
    expect(await GATES['demo-reset'](fakeDb({ eg_demo_settings: noTable('eg_demo_settings') }), NOW)).toBe('idle')
    expect(await GATES['demo-reset'](fakeDb({ eg_demo_settings: new Error('boom') }), NOW)).toBe('unknown')
  })
  it('shipment-tracking: idle with no order shipped in 45 days, work with one, unknown on errors', async () => {
    expect(await GATES['shipment-tracking'](fakeDb({ eg_orders: null }), NOW)).toBe('idle')
    expect(await GATES['shipment-tracking'](fakeDb({ eg_orders: row }), NOW)).toBe('work')
    expect(await GATES['shipment-tracking'](fakeDb({ eg_orders: new Error('boom') }), NOW)).toBe('unknown')
  })
  it('member-dunning: always work at 03:00 UTC (card expiry), otherwise idle only with no past-due membership or subscription', async () => {
    const at3 = new Date('2026-12-05T03:02:00Z')
    const quiet: Record<string, Answer> = { eg_memberships: null, eg_product_subscriptions: null }
    expect(await GATES['member-dunning'](fakeDb(quiet), at3)).toBe('work')
    expect(await GATES['member-dunning'](fakeDb(quiet), HOURLY)).toBe('idle')
    expect(await GATES['member-dunning'](fakeDb({ ...quiet, eg_memberships: row }), HOURLY)).toBe('work')
    expect(await GATES['member-dunning'](fakeDb({ ...quiet, eg_product_subscriptions: row }), HOURLY)).toBe('work')
    expect(await GATES['member-dunning'](fakeDb({ ...quiet, eg_memberships: new Error('boom') }), HOURLY)).toBe('unknown')
  })
  it('has no gate for the jobs that cannot be proven idle cheaply', () => {
    expect(GATES['prune-submissions']).toBeUndefined()
    expect(GATES['prune-email-log']).toBeUndefined()
    expect(GATES.cleanup).toBeUndefined()
    expect(GATES['webhook-deliveries']).toBeDefined()
  })
  it('keeps the constants the gates copy in step with their jobs', () => {
    const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
    expect(read('src/features/ecommerce/lib/displayCurrency.ts')).toMatch(/AUTO_RATE_MAX_AGE_HOURS = 23\b/)
    expect(read('src/features/clientReports/core.ts')).toMatch(/cadence === 'weekly' \? 7 : 30\) \* 86_400_000/)
    expect(read('src/features/clientReports/core.ts')).toMatch(/gap - 300_000/)
    expect(read('src/features/demos/core.ts')).toMatch(/every === 'hourly' \? 3_600_000 : 86_400_000/)
    expect(read('src/features/demos/core.ts')).toMatch(/gap - 300_000/)
  })
})

describe('checkGates', () => {
  it('returns nothing without a database, and unknown for a throwing gate', async () => {
    expect(await checkGates(null, NOW)).toEqual({})
    const broken: GateDb = {
      prepare() {
        throw new Error('no prepare')
      },
    }
    const result = await checkGates(broken, NOW)
    expect(Object.values(result).every((g) => g === 'unknown')).toBe(true)
    expect(Object.keys(result).sort()).toEqual(Object.keys(GATES).sort())
  })
  it('is used by the cron route, which skips a job only on idle', () => {
    const route = readFileSync(join(process.cwd(), 'src/app/(engage)/api/cron/publish-scheduled/route.ts'), 'utf8')
    expect(route).toContain('checkGates')
    expect(route).toContain("gates.schedules === 'idle'")
    expect(route).toContain("gates[job.name] === 'idle'")
    // The engine starts only when some job will run.
    expect(route).toContain('const anyWork = hourly ||')
    expect(route.indexOf('await getEngine()')).toBeGreaterThan(route.indexOf('await checkGates'))
  })
})
