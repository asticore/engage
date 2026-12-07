import { checkGates, type GateDb } from './gate'
import { listDisabledJobs } from './jobState'
import { isHourlyTick } from './model'
import { CRON_JOBS } from './registry'

/**
 * The fast path for a cron tick with nothing to do. The Worker entry calls this before it wakes Next.js: when every
 * five-minute job's SQL gate says `idle` (and it is not the hourly tick), the tick is recorded here with one batched
 * write and the app is never called. Anything else returns false and the normal route runs as before.
 *
 * It writes the same rows the route would: one finished row per job that is switched on, so the Scheduled tasks screen
 * and its heartbeat (the `schedules` row) look the same. Only `D1` is used.
 */

type BatchDb = GateDb & {
  prepare(sql: string): { bind(...values: unknown[]): { first<T = unknown>(): Promise<T | null> } }
  batch?: (statements: unknown[]) => Promise<unknown>
}

type D1Like = BatchDb & { prepare(sql: string): ReturnType<BatchDb['prepare']> & { bind(...values: unknown[]): unknown } }

export async function runIdleTick(db: unknown, now: Date): Promise<boolean> {
  const d1 = db as (D1Like & D1Database) | null | undefined
  if (!d1 || typeof d1.batch !== 'function' || isHourlyTick(now)) return false
  try {
    const jobs = CRON_JOBS.filter((job) => job.source === 'cron' && job.schedule === 'every 5 minutes')
    const gates = await checkGates(d1, now)
    if (jobs.some((job) => gates[job.name] !== 'idle')) return false
    const disabled = await listDisabledJobs(d1)
    const stamp = now.toISOString()
    const insert = 'INSERT INTO `eg_cron_runs` (job, started_at, finished_at, ok, error, duration_ms) VALUES (?, ?, ?, 1, NULL, 0)'
    const rows = jobs.filter((job) => job.name === 'schedules' || !disabled.has(job.name))
    await d1.batch(rows.map((job) => d1.prepare(insert).bind(job.name, stamp, stamp)))
    return true
  } catch {
    return false
  }
}
