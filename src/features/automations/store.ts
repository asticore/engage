import { isFailing, PAUSE_AFTER } from './health'
import { parseAutomation, type AutomationInput } from './model'

/** Automations and their runs, in plain SQL on D1. Tables: migration 20270417_100000_automations. */

type Stmt = { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<{ meta?: { last_row_id?: number; changes?: number } }> } }
export type D1 = { prepare: (sql: string) => Stmt }
type Row = Record<string, unknown>

const all = async (d1: D1, sql: string, ...args: unknown[]): Promise<Row[]> => (await d1.prepare(sql).bind(...args).all<Row>()).results
const run = async (d1: D1, sql: string, ...args: unknown[]) => (await d1.prepare(sql).bind(...args).run()).meta ?? {}

export type Automation = AutomationInput & { id: number; createdBy: number | null; nextRunAt: string | null; runCount: number; failures: number }
export type RunStatus = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped'

/** What a run carries between steps. `vars` fills the merge tags; `writing` is the half-written article. */
export type RunContext = {
  vars: Record<string, string>
  doc?: { collection: string; id: number }
  requesterId?: number
  approverId?: number
  writing?: Record<string, unknown>
}
export type Run = { id: number; automationId: number; status: RunStatus; step: number; context: RunContext; error: string; attempts: number; startedAt: string; finishedAt: string | null }

const parseJson = (value: unknown): unknown => {
  try {
    return JSON.parse(String(value ?? ''))
  } catch {
    return null
  }
}

function toAutomation(r: Row): Automation | null {
  const parsed = parseAutomation({ id: r.id, name: r.name, enabled: Number(r.enabled) !== 0, trigger: parseJson(r.trigger_json), steps: parseJson(r.steps_json) })
  if (parsed.ok === false) return null
  return { ...parsed.value, id: Number(r.id), createdBy: r.created_by === null ? null : Number(r.created_by), nextRunAt: r.next_run_at ? String(r.next_run_at) : null, runCount: Number(r.run_count ?? 0), failures: Number(r.failures ?? 0) }
}

const toRun = (r: Row): Run => {
  const context = parseJson(r.context) as RunContext | null
  return { id: Number(r.id), automationId: Number(r.automation_id), status: String(r.status) as RunStatus, step: Number(r.step ?? 0), context: { ...(context ?? {}), vars: context?.vars ?? {} }, error: String(r.error ?? ''), attempts: Number(r.attempts ?? 0), startedAt: String(r.started_at ?? ''), finishedAt: r.finished_at ? String(r.finished_at) : null }
}

export async function listAutomations(d1: D1): Promise<Automation[]> {
  return (await all(d1, 'SELECT * FROM eg_automations ORDER BY id')).map(toAutomation).filter((a): a is Automation => a !== null)
}

export async function getAutomation(d1: D1, id: number): Promise<Automation | null> {
  const rows = await all(d1, 'SELECT * FROM eg_automations WHERE id = ?1', id)
  return rows[0] ? toAutomation(rows[0]) : null
}

/** Adds or updates one. Returns its id, or null when an update names one that is gone. Saving clears the failure count, and the person who saves it owns it from then on (runs act with their rights). */
export async function saveAutomation(d1: D1, a: AutomationInput, nextRunAt: string | null, userId: number, nowIso: string): Promise<number | null> {
  const event = a.trigger.kind === 'event' ? a.trigger.event : null
  const values = [a.name, a.enabled ? 1 : 0, JSON.stringify(a.trigger), event, JSON.stringify(a.steps), a.enabled ? nextRunAt : null, nowIso]
  if (a.id) {
    const meta = await run(d1, 'UPDATE eg_automations SET name=?1, enabled=?2, trigger_json=?3, trigger_event=?4, steps_json=?5, next_run_at=?6, updated_at=?7, failures=0, created_by=?8 WHERE id=?9', ...values, userId, a.id)
    return meta.changes === 0 ? null : a.id
  }
  const meta = await run(d1, 'INSERT INTO eg_automations (name, enabled, trigger_json, trigger_event, steps_json, next_run_at, updated_at, created_at, created_by) VALUES (?1,?2,?3,?4,?5,?6,?7,?7,?8)', ...values, userId)
  return Number(meta.last_row_id)
}

/** Removes an automation, its history and anything of it still running. */
export async function deleteAutomation(d1: D1, id: number): Promise<void> {
  await run(d1, 'DELETE FROM eg_automation_runs WHERE automation_id = ?1', id)
  await run(d1, 'DELETE FROM eg_automations WHERE id = ?1', id)
}

export async function dueAutomations(d1: D1, nowIso: string): Promise<Automation[]> {
  return (await all(d1, 'SELECT * FROM eg_automations WHERE enabled = 1 AND next_run_at IS NOT NULL AND next_run_at <= ?1 ORDER BY next_run_at LIMIT 20', nowIso)).map(toAutomation).filter((a): a is Automation => a !== null)
}

/** Moves a schedule on. Only one caller wins, so a tick that overlaps another cannot start the same run twice. */
export async function claimSchedule(d1: D1, a: Automation, next: string | null): Promise<boolean> {
  return ((await run(d1, 'UPDATE eg_automations SET next_run_at = ?1 WHERE id = ?2 AND next_run_at = ?3 AND enabled = 1', next, a.id, a.nextRunAt)).changes ?? 0) > 0
}

export async function automationsForEvent(d1: D1, event: string): Promise<Automation[]> {
  return (await all(d1, 'SELECT * FROM eg_automations WHERE enabled = 1 AND trigger_event = ?1 ORDER BY id LIMIT 50', event)).map(toAutomation).filter((a): a is Automation => a !== null)
}

export async function startRun(d1: D1, automationId: number, context: RunContext, nowIso: string): Promise<number> {
  await run(d1, 'UPDATE eg_automations SET run_count = run_count + 1 WHERE id = ?1', automationId)
  return Number((await run(d1, "INSERT INTO eg_automation_runs (automation_id, status, step, context, attempts, started_at, updated_at) VALUES (?1,'queued',0,?2,0,?3,?3)", automationId, JSON.stringify(context), nowIso)).last_row_id)
}

/** True while a run of this automation is starting or working. */
export async function isWorking(d1: D1, automationId: number): Promise<boolean> {
  return (await all(d1, "SELECT 1 AS x FROM eg_automation_runs WHERE automation_id = ?1 AND status IN ('queued','running') LIMIT 1", automationId)).length > 0
}

export async function runsSince(d1: D1, automationId: number, sinceIso: string): Promise<number> {
  return Number((await all(d1, 'SELECT COUNT(*) AS n FROM eg_automation_runs WHERE automation_id = ?1 AND started_at >= ?2', automationId, sinceIso))[0]?.n ?? 0)
}

/** Runs ready to go: queued, or left "running" by a tick that died (its lease ran out). */
export async function readyRuns(d1: D1, nowIso: string, limit = 20): Promise<Run[]> {
  return (await all(d1, "SELECT * FROM eg_automation_runs WHERE status = 'queued' OR (status = 'running' AND locked_until <= ?1) ORDER BY id LIMIT ?2", nowIso, limit)).map(toRun)
}

/** Taking over a run whose lease ran out counts as an attempt, so one that keeps dying is given up. */
export async function claimRun(d1: D1, id: number, nowIso: string, lockedUntil: string): Promise<boolean> {
  return ((await run(d1, "UPDATE eg_automation_runs SET attempts = attempts + (status = 'running'), status = 'running', locked_until = ?1, updated_at = ?2 WHERE id = ?3 AND (status = 'queued' OR (status = 'running' AND locked_until <= ?2))", lockedUntil, nowIso, id)).changes ?? 0) > 0
}

export async function saveRun(d1: D1, r: Run, nowIso: string, extra: { lockedUntil?: string | null; refKey?: string | null; onlyWaiting?: boolean } = {}): Promise<boolean> {
  const meta = await run(d1, 'UPDATE eg_automation_runs SET status=?1, step=?2, context=?3, error=?4, attempts=?5, locked_until=?6, ref_key=?7, updated_at=?8, finished_at=?9 WHERE id=?10' + (extra.onlyWaiting ? " AND status = 'waiting'" : ''), r.status, r.step, JSON.stringify(r.context), r.error, r.attempts, extra.lockedUntil ?? null, extra.refKey ?? null, nowIso, r.finishedAt, r.id)
  return meta.changes !== 0
}

/** Runs waiting on the approval of one document. */
export async function waitingRuns(d1: D1, refKey: string): Promise<Run[]> {
  return (await all(d1, "SELECT * FROM eg_automation_runs WHERE status = 'waiting' AND ref_key = ?1 ORDER BY id", refKey)).map(toRun)
}

/** Ends a waiting or queued run by hand. */
export async function stopRun(d1: D1, id: number, nowIso: string): Promise<boolean> {
  return ((await run(d1, "UPDATE eg_automation_runs SET status = 'stopped', finished_at = ?1, updated_at = ?1 WHERE id = ?2 AND status IN ('queued','waiting')", nowIso, id)).changes ?? 0) > 0
}

export async function recentRuns(d1: D1, limit = 30): Promise<Run[]> {
  return (await all(d1, 'SELECT * FROM eg_automation_runs ORDER BY id DESC LIMIT ?1', limit)).map(toRun)
}

/** Counts a failure, or clears the count after a success. Returns the failures in a row. */
export async function recordResult(d1: D1, automationId: number, ok: boolean): Promise<number> {
  await run(d1, ok ? 'UPDATE eg_automations SET failures = 0 WHERE id = ?1' : 'UPDATE eg_automations SET failures = failures + 1 WHERE id = ?1', automationId)
  return ok ? 0 : Number((await all(d1, 'SELECT failures FROM eg_automations WHERE id = ?1', automationId))[0]?.failures ?? 0)
}

export async function setEnabled(d1: D1, id: number, enabled: boolean, nextRunAt: string | null, nowIso: string): Promise<void> {
  await run(d1, 'UPDATE eg_automations SET enabled = ?1, next_run_at = ?2, updated_at = ?3, failures = CASE WHEN ?1 = 1 THEN 0 ELSE failures END WHERE id = ?4', enabled ? 1 : 0, enabled ? nextRunAt : null, nowIso, id)
}

export { isFailing, PAUSE_AFTER }

export async function countFailing(d1: D1): Promise<number> {
  return Number((await all(d1, 'SELECT COUNT(*) AS n FROM eg_automations WHERE failures > 0 AND (enabled = 1 OR failures >= ?1)', PAUSE_AFTER))[0]?.n ?? 0)
}

/** Takes the failure mark off, for someone who has seen it and switched the automation off. */
export async function clearFailures(d1: D1, id: number): Promise<void> {
  await run(d1, 'UPDATE eg_automations SET failures = 0 WHERE id = ?1', id)
}

/** Puts the latest failed run back in the queue at the step that failed, so finished steps are not done twice. False when there is none. */
export async function retryRun(d1: D1, automationId: number, nowIso: string): Promise<boolean> {
  return ((await run(d1, "UPDATE eg_automation_runs SET status = 'queued', attempts = 0, error = '', locked_until = NULL, finished_at = NULL, updated_at = ?1 WHERE status = 'failed' AND id = (SELECT MAX(id) FROM eg_automation_runs WHERE automation_id = ?2)", nowIso, automationId)).changes ?? 0) > 0
}

/** Finished runs are kept for 90 days. */
export async function pruneRuns(d1: D1, now: Date): Promise<void> {
  await run(d1, 'DELETE FROM eg_automation_runs WHERE finished_at IS NOT NULL AND finished_at < ?1', new Date(now.getTime() - 90 * 86_400_000).toISOString())
}
