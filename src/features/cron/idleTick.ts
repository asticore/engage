import { checkGates, type GateDb } from './gate'
import { listDisabledJobs } from './jobState'
import { isHourlyTick, retentionCutoff } from './model'
import { CRON_JOBS } from './registry'

/**
 * The fast path for a cron tick with nothing to do. The Worker entry calls this before it wakes Next.js: when every
 * job that runs on this tick has an SQL gate that says `idle` (the five-minute jobs, plus the hourly jobs on the first
 * tick of the hour), the tick is recorded here with one batched write and the app is never called. Anything else
 * returns false and the normal route runs as before.
 *
 * It writes the same rows the route would: one finished row per job that is switched on, so the Scheduled tasks screen
 * and its heartbeat (the `schedules` row) look the same. On the hourly tick it also runs the run-history prune that
 * runJob does (eg_cron_runs rows past the retention). Only `D1` is used.
 *
 * A hourly job with no gate (prune-submissions, prune-email-log, cleanup) is never idle, so it sends the tick down the
 * normal route. So does the email gate on the first tick of the hour (membership renewals run then).
 */

type BatchDb = GateDb & {
  prepare(sql: string): { bind(...values: unknown[]): { first<T = unknown>(): Promise<T | null> } }
  batch?: (statements: unknown[]) => Promise<unknown>
}

type D1Like = BatchDb & { prepare(sql: string): ReturnType<BatchDb['prepare']> & { bind(...values: unknown[]): unknown } }

export async function runIdleTick(db: unknown, now: Date): Promise<boolean> {
  const d1 = db as (D1Like & D1Database) | null | undefined
  if (!d1 || typeof d1.batch !== 'function') return false
  try {
    const hourly = isHourlyTick(now)
    // Every job the route would run on this tick. A job with no gate in GATES is missing from `gates` and blocks the fast path.
    const jobs = CRON_JOBS.filter((job) => job.source === 'cron' && (job.schedule === 'every 5 minutes' || (hourly && job.schedule === 'hourly')))
    const gates = await checkGates(d1, now)
    if (jobs.some((job) => gates[job.name] !== 'idle')) return false
    const disabled = await listDisabledJobs(d1)
    const stamp = now.toISOString()
    const insert = 'INSERT INTO `eg_cron_runs` (job, started_at, finished_at, ok, error, duration_ms) VALUES (?, ?, ?, 1, NULL, 0)'
    const rows = jobs.filter((job) => job.name === 'schedules' || !disabled.has(job.name))
    const statements: unknown[] = rows.map((job) => d1.prepare(insert).bind(job.name, stamp, stamp))
    // runJob prunes the run history on the hourly tick; the same statement, in the same batch.
    if (hourly) statements.push(d1.prepare('DELETE FROM `eg_cron_runs` WHERE started_at < ?').bind(retentionCutoff(now)))
    await d1.batch(statements)
    return true
  } catch {
    return false
  }
}
