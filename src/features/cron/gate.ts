import { clampInterval } from '@/features/gcalSync/map'
import { ERROR_ALERT_WINDOW_MS } from '@/features/errors/spikeAlert'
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
  pagespeed: (db) => rowExists(db, 'SELECT 1 AS x FROM eg_pagespeed_queue LIMIT 1', []),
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
