/** Time saved counts in `eg_engage_meta` (no table of its own): one row per month and kind. */

import { parseEstimates, minutesSaved, type Counts, type Estimates, type SavedKind } from './model'

const COUNT = 'time_saved:'
const ESTIMATES = 'time_saved_estimates'

type D1 = { prepare: (sql: string) => { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }> } } }
const rows = async <T>(d1: D1, sql: string, ...args: unknown[]): Promise<T[]> => (await d1.prepare(sql).bind(...args).all<T>()).results

const monthPrefix = (now: Date): string => `${COUNT}${now.toISOString().slice(0, 7)}:`

/** Adds to this month's count. Never throws: a counter must not fail the work it counts. */
export async function recordSaved(d1: unknown, kind: SavedKind, count = 1, now: Date = new Date()): Promise<void> {
  if (count < 1) return
  try {
    await rows(d1 as D1, 'INSERT INTO eg_engage_meta (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + CAST(excluded.value AS INTEGER) AS TEXT) RETURNING key', monthPrefix(now) + kind, String(count))
  } catch (error) {
    console.error('Could not count the time saved:', error)
  }
}

export async function readEstimates(d1: unknown): Promise<Estimates> {
  const [row] = await rows<{ value: string }>(d1 as D1, 'SELECT value FROM eg_engage_meta WHERE key = ?1', ESTIMATES)
  try {
    return parseEstimates(JSON.parse(row?.value ?? '{}'))
  } catch {
    return parseEstimates({})
  }
}

export async function saveEstimates(d1: unknown, input: unknown): Promise<Estimates> {
  const estimates = parseEstimates(input)
  await rows(d1 as D1, 'INSERT INTO eg_engage_meta (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = excluded.value RETURNING key', ESTIMATES, JSON.stringify(estimates))
  return estimates
}

/** Minutes saved since the start of this month (UTC). */
export async function minutesSavedThisMonth(d1: unknown, now: Date = new Date()): Promise<number> {
  const prefix = monthPrefix(now)
  const found = await rows<{ key: string; value: string }>(d1 as D1, 'SELECT key, value FROM eg_engage_meta WHERE substr(key, 1, ?1) = ?2', prefix.length, prefix)
  if (found.length === 0) return 0
  const counts = Object.fromEntries(found.map((r) => [r.key.slice(prefix.length), Number(r.value) || 0])) as Counts
  return minutesSaved(counts, await readEstimates(d1))
}
