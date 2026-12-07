import { clampInterval } from '@/features/gcalSync/map'
import { ERROR_ALERT_WINDOW_MS } from '@/features/errors/alertWindow'
import { isHourlyTick } from './model'

/**
 * Cheap "is there anything to do?" checks for the five-minute jobs, run with plain SQL before a job's own code is
 * loaded. A job whose gate says `idle` is recorded as a quick run and its body is skipped, which saves loading the
 * job's modules and the engine calls it would make just to find nothing.
 *
 * The rule that keeps this safe: only a check that proves there is nothing to do may return `idle`. Anything else,
 * including a query that fails for a reason other than the table not existing yet, is `unknown`, and `unknown` runs
 * the job exactly as before. A wrong gate may cost time but must never skip work.
 */

export type Gate = 'idle' | 'work' | 'unknown'

export type GateDb = {
  prepare(sql: string): { bind(...values: unknown[]): { first<T = unknown>(): Promise<T | null> } }
}

/** "no such table: eg_x" for the given table, which for a lazily created table means nothing was ever saved. */
const missingTable = (error: unknown, table: string): boolean => error instanceof Error && error.message.includes(`no such table: ${table}`)

/** Runs a query that returns a row when there is work and none when there is not. */
async function rowExists(db: GateDb, sql: string, params: unknown[], lazyTable?: string): Promise<Gate> {
  try {
    const row = await db.prepare(sql).bind(...params).first()
    return row ? 'work' : 'idle'
  } catch (error) {
    return lazyTable && missingTable(error, lazyTable) ? 'idle' : 'unknown'
  }
}

/** The worst of several parts: any work wins, then any unknown, otherwise idle. */
export const combine = (parts: Gate[]): Gate => (parts.includes('work') ? 'work' : parts.includes('unknown') ? 'unknown' : 'idle')

type GcalRow = { enabled: number | null; last_run_at: string | null; interval_min: number | null }
const GCAL_SLACK_MS = 30_000
const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000
/** Slack the report and demo jobs allow before a period counts as due (same value as their own checks). */
const REPORT_SLACK_MS = 300_000
/** Same value as AUTO_RATE_MAX_AGE_HOURS in src/features/ecommerce/lib/displayCurrency.ts (a test checks the two agree). */
const DISPLAY_RATE_MAX_AGE_HOURS = 23

export const GATES: Record<string, (db: GateDb, now: Date) => Promise<Gate>> = {
  // Scheduled publishing also runs due releases and chases overdue reviews, so all three have to be quiet.
  schedules: async (db, now) => {
    const iso = now.toISOString()
    return combine(
      await Promise.all([
        rowExists(db, 'SELECT 1 AS x FROM `eg_scheduled_publishes` WHERE (publish_at <= ?1 AND publish_done = 0) OR (unpublish_at <= ?1 AND unpublish_done = 0) LIMIT 1', [iso]),
        rowExists(db, "SELECT 1 AS x FROM eg_releases WHERE status = 'open' AND publish_at IS NOT NULL AND publish_at <= ?1 LIMIT 1", [iso], 'eg_releases'),
        // Overdue-review reminders exist only for an active workflow with a due-days limit.
        rowExists(db, 'SELECT 1 AS x FROM eg_approval_workflows WHERE active = 1 AND review_due_days > 0 LIMIT 1', []),
      ]),
    )
  },
  // Deliveries that are due. The hourly tick also trims the log (see processDue), so it always runs.
  'webhook-deliveries': async (db, now) => {
    if (isHourlyTick(now)) return 'work'
    return rowExists(db, "SELECT 1 AS x FROM eg_webhook_deliveries WHERE status = 'pending' AND next_attempt_at <= ?1 LIMIT 1", [now.toISOString()])
  },
  // Same rule as the job: off, or not yet time for the interval, means nothing to do.
  'gcal-sync': async (db, now) => {
    try {
      const row = await db.prepare('SELECT enabled, last_run_at, interval_min FROM eg_gcal_config WHERE id = 1').bind().first<GcalRow>()
      if (!row || Number(row.enabled) !== 1) return 'idle'
      if (!row.last_run_at) return 'work'
      const interval = clampInterval(row.interval_min)
      const last = new Date(row.last_run_at).getTime()
      if (Number.isNaN(last)) return 'unknown'
      return now.getTime() - last >= interval * 60_000 - GCAL_SLACK_MS ? 'work' : 'idle'
    } catch (error) {
      return missingTable(error, 'eg_gcal_config') ? 'idle' : 'unknown'
    }
  },
  // With nothing queued there is nothing to run, and nothing for the "setting is off" clean-up to delete.
  // Form webhooks waiting for a retry that is now due.
  'webhooks-retry': (db, now) =>
    rowExists(db, "SELECT 1 AS x FROM eg_form_submissions WHERE webhook_state = 'retry' AND webhook_retry_at <= ?1 LIMIT 1", [now.toISOString()], 'eg_form_submissions'),
  // Gift cards scheduled to send that are now due.
  'gift-cards': (db, now) =>
    rowExists(db, "SELECT 1 AS x FROM eg_gift_cards WHERE status = 'pending' AND send_at <= ?1 LIMIT 1", [now.toISOString()], 'eg_gift_cards'),
  // The alert needs the threshold (at least 1) of new errors in the last 15 minutes, so none logged means nothing to do.
  'error-alert': (db, now) =>
    rowExists(db, 'SELECT 1 AS x FROM eg_error_log WHERE first_seen >= ?1 LIMIT 1', [new Date(now.getTime() - ERROR_ALERT_WINDOW_MS).toISOString()], 'eg_error_log'),
  // Four parts share this job; each must be quiet. Cart reminders are bounded by the 14-day window and the longest cart lifetime (365 days).
  'abandoned-carts': async (db, now) => {
    const iso = now.toISOString()
    const day = 24 * 3_600_000
    const abandonedSince = new Date(now.getTime() - 14 * day).toISOString()
    const expirySince = new Date(now.getTime() - 365 * day).toISOString()
    return combine(
      await Promise.all([
        rowExists(
          db,
          "SELECT 1 AS x FROM eg_carts WHERE email IS NOT NULL AND email != '' AND purchased_at IS NULL AND recovered_at IS NULL AND COALESCE(unsubscribed,0) = 0 AND COALESCE(reminders_sent,0) < 2 AND updated_at > ?1 LIMIT 1",
          [abandonedSince],
          'eg_carts',
        ),
        rowExists(
          db,
          "SELECT 1 AS x FROM eg_carts WHERE email IS NOT NULL AND email != '' AND customer_id IS NULL AND purchased_at IS NULL AND recovered_at IS NULL AND expiry_reminder_at IS NULL AND COALESCE(unsubscribed,0) = 0 AND updated_at > ?1 LIMIT 1",
          [expirySince],
          'eg_carts',
        ),
        rowExists(db, 'SELECT 1 AS x FROM eg_stock_reservations WHERE expires_at <= ?1 LIMIT 1', [iso], 'eg_stock_reservations'),
        // Waiting-list sweep looks at lines that are offered or pending.
        rowExists(db, "SELECT 1 AS x FROM eg_stock_subscriptions WHERE status IN ('offered','pending') LIMIT 1", [], 'eg_stock_subscriptions'),
      ]),
    )
  },
  // A crawl in progress always continues; otherwise it runs only when the schedule is on and due (same hours as scheduleDue in the crawl store).
  'seo-crawl': async (db, now) => {
    try {
      const sched = await db.prepare('SELECT schedule FROM eg_seo_crawl_config WHERE id = 1').bind().first<{ schedule: string | null }>().catch((e: unknown): null => {
        if (missingTable(e, 'eg_seo_crawl_config')) return null
        throw e
      })
      const latest = await db.prepare('SELECT status, started_at FROM eg_seo_crawl_runs ORDER BY id DESC LIMIT 1').bind().first<{ status: string | null; started_at: string | null }>().catch((e: unknown): null => {
        if (missingTable(e, 'eg_seo_crawl_runs')) return null
        throw e
      })
      if (latest && latest.status !== 'done') return 'work'
      const schedule = sched?.schedule
      if (schedule !== 'daily' && schedule !== 'weekly') return 'idle'
      if (!latest?.started_at) return 'work'
      const started = new Date(latest.started_at).getTime()
      if (Number.isNaN(started)) return 'unknown'
      const hours = schedule === 'daily' ? 23 : 24 * 7 - 1
      return now.getTime() - started >= hours * 3_600_000 ? 'work' : 'idle'
    } catch {
      return 'unknown'
    }
  },
  // Seven parts share this job. Membership renewals run in the first five minutes of the hour, so that window always runs.
  // The checks are deliberately wider than each part's own window (any future event, any open quote, any future booking).
  'scheduled-emails': async (db, now) => {
    if (now.getUTCMinutes() < 5) return 'work'
    const iso = now.toISOString()
    return combine(
      await Promise.all([
        rowExists(db, 'SELECT 1 AS x FROM eg_events WHERE start_date > ?1 LIMIT 1', [iso], 'eg_events'),
        rowExists(db, "SELECT 1 AS x FROM eg_bookings WHERE status = 'pending_payment' LIMIT 1", [], 'eg_bookings'),
        rowExists(
          db,
          "SELECT 1 AS x FROM eg_bookings WHERE order_id IS NULL AND payment_intent_id IS NOT NULL AND paid_cents > 0 AND status IN ('confirmed','completed') AND refunded_cents < paid_cents LIMIT 1",
          [],
          'eg_bookings',
        ),
        rowExists(db, "SELECT 1 AS x FROM eg_bookings WHERE status = 'confirmed' AND reminder_sent_at IS NULL AND start_ms > ?1 LIMIT 1", [now.getTime()], 'eg_bookings'),
        rowExists(db, "SELECT 1 AS x FROM eg_quote_requests WHERE status IN ('quoted','countered') AND valid_until IS NOT NULL LIMIT 1", [], 'eg_quote_requests'),
        rowExists(db, "SELECT 1 AS x FROM eg_quote_requests WHERE kind = 'bid' AND status = 'new' LIMIT 1", [], 'eg_quote_requests'),
      ]),
    )
  },
  pagespeed: (db) => rowExists(db, 'SELECT 1 AS x FROM eg_pagespeed_queue LIMIT 1', []),

  // Hourly jobs. Each query mirrors the job's own selection (same columns, same comparisons), and where the job adds a
  // condition the gate leaves out, the gate says more work, never less. Jobs with no gate here (prune-submissions,
  // prune-email-log, cleanup) always run; see the note on the hourly fast path in idleTick.ts.

  // Reminders for open cards due by tomorrow that were not yet reminded for that due date (the job also skips the last column).
  'taskboard-due': (db, now) =>
    rowExists(
      db,
      "SELECT 1 AS x FROM eg_task_cards k WHERE k.assignee_id IS NOT NULL AND k.archived_at IS NULL AND k.due_date IS NOT NULL AND k.due_date <= ?1 AND (k.due_notified IS NULL OR k.due_notified <> k.due_date) LIMIT 1",
      [new Date(now.getTime() + DAY_MS).toISOString().slice(0, 10)],
    ),
  // Same selection as the affiliate payable job (pending, not yet emailed, eligible by now).
  'affiliate-payable': (db, now) =>
    rowExists(db, "SELECT 1 AS x FROM eg_affiliate_commissions WHERE status = 'pending' AND payable_notified = 0 AND amount_cents > 0 AND eligible_at IS NOT NULL AND eligible_at <= ?1 LIMIT 1", [now.toISOString()]),
  // Weekly reports are due 7 days after the last send, monthly (and any other cadence except none) 30 days, less 5 minutes (isReportDue).
  'client-reports': (db, now) =>
    rowExists(
      db,
      "SELECT 1 AS x FROM eg_client_reports WHERE COALESCE(revoked, 0) = 0 AND ((cadence = 'weekly' AND (last_sent_at IS NULL OR julianday(last_sent_at) IS NULL OR julianday(last_sent_at) <= julianday(?1))) OR (COALESCE(cadence, '') NOT IN ('none', 'weekly') AND (last_sent_at IS NULL OR julianday(last_sent_at) IS NULL OR julianday(last_sent_at) <= julianday(?2)))) LIMIT 1",
      [new Date(now.getTime() - (7 * DAY_MS - REPORT_SLACK_MS)).toISOString(), new Date(now.getTime() - (30 * DAY_MS - REPORT_SLACK_MS)).toISOString()],
    ),
  // Automatic display rates are refreshed when missing, older than the job's maximum age, or fetched for another shop currency.
  // The shop currency comes from the shop settings row (general_currency); a missing or different value counts as work.
  'display-rates': (db, now) =>
    rowExists(
      db,
      "SELECT 1 AS x FROM eg_shop_display_currencies WHERE enabled = 1 AND rate_mode = 'auto' AND (auto_rate_base IS NULL OR COALESCE(auto_rate_base, '') <> COALESCE((SELECT general_currency FROM eg_shop_settings ORDER BY id LIMIT 1), '') OR julianday(auto_rate_at) IS NULL OR julianday(auto_rate_at) <= julianday(?1)) LIMIT 1",
      [new Date(now.getTime() - DISPLAY_RATE_MAX_AGE_HOURS * HOUR_MS).toISOString()],
    ),
  // The reset is due on the schedule in the demo settings (isResetDue). A missing row is the default: off.
  'demo-reset': async (db, now) => {
    try {
      const row = await db.prepare('SELECT reset_every, last_reset_at FROM eg_demo_settings WHERE id = 1').bind().first<{ reset_every: string | null; last_reset_at: string | null }>()
      if (!row || row.reset_every === 'off') return 'idle'
      if (row.reset_every !== 'hourly' && row.reset_every !== 'daily') return 'unknown'
      if (!row.last_reset_at) return 'work'
      const last = Date.parse(row.last_reset_at)
      if (Number.isNaN(last)) return 'work'
      const gap = row.reset_every === 'hourly' ? HOUR_MS : DAY_MS
      return now.getTime() - last >= gap - REPORT_SLACK_MS ? 'work' : 'idle'
    } catch (error) {
      return missingTable(error, 'eg_demo_settings') ? 'idle' : 'unknown'
    }
  },
  // Orders shipped in the last 45 days are polled for tracking (pollTracking). No such order means nothing to poll.
  'shipment-tracking': (db, now) => rowExists(db, 'SELECT 1 AS x FROM eg_orders WHERE shipped_at > ?1 LIMIT 1', [new Date(now.getTime() - 45 * DAY_MS).toISOString()]),
  // Failed membership payments and failed product-subscription payments (both 'past-due'). The daily card-expiry sweep runs at 03:00 UTC.
  'member-dunning': async (db, now) => {
    if (now.getUTCHours() === 3) return 'work'
    return combine(
      await Promise.all([
        rowExists(db, "SELECT 1 AS x FROM eg_memberships WHERE status = 'past-due' LIMIT 1", []),
        rowExists(db, "SELECT 1 AS x FROM eg_product_subscriptions WHERE status = 'past-due' LIMIT 1", []),
      ]),
    )
  },
}

/** One gate per job that has one. A throwing gate counts as unknown. */
export async function checkGates(db: GateDb | null | undefined, now: Date): Promise<Record<string, Gate>> {
  const result: Record<string, Gate> = {}
  if (!db) return result
  await Promise.all(
    Object.entries(GATES).map(async ([job, gate]) => {
      try {
        result[job] = await gate(db, now)
      } catch {
        result[job] = 'unknown'
      }
    }),
  )
  return result
}
