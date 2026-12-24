/** The weekly note is a built-in automation, on by default. Turning it off (or deleting it) stops the note for the site. */

import { nextRunAt } from '@/features/automations/model'
import { saveAutomation, type D1 } from '@/features/automations/store'
import { loadSiteDetails } from '@/features/site/details'
import { addHomeTask, firstAdminId } from '@/features/taskboard/homeTasks'

/** Kept in `eg_engage_meta`, so it is added once, also when two requests arrive together, and never again after a delete. */
const MARK = 'rewards_note_automation'

const rows = async <T>(d1: D1, sql: string, ...args: unknown[]): Promise<T[]> => (await d1.prepare(sql).bind(...args).all<T>()).results

export async function ensureNoteAutomation(d1: D1, now: Date = new Date()): Promise<void> {
  if ((await rows(d1, 'SELECT key FROM eg_engage_meta WHERE key = ?1', MARK)).length > 0) return
  const owner = await firstAdminId(d1 as never)
  if (owner === null) return
  const trigger = { kind: 'schedule', every: 'week', weekday: 4, day: 1, time: '09:00' } as const
  const next = nextRunAt(trigger, now, (await loadSiteDetails()).timezone || 'UTC')?.toISOString() ?? null
  if ((await rows(d1, "INSERT INTO eg_engage_meta (key, value) VALUES (?1, '1') ON CONFLICT (key) DO NOTHING RETURNING key", MARK)).length === 0) return
  try {
    await saveAutomation(d1, { name: 'Weekly note: Your site this week', enabled: true, trigger, steps: [{ type: 'weekly_note' }] }, next, owner, now.toISOString())
  } catch (error) {
    await rows(d1, 'DELETE FROM eg_engage_meta WHERE key = ?1 RETURNING key', MARK)
    throw error
  }
}

/** Puts this week's next step on the person's task list and puts away the one from earlier weeks. */
export async function addNoteTask(d1: D1, userId: number, week: string, step: { title: string; href: string }, now: Date): Promise<void> {
  const stamp = now.toISOString()
  const mine = `note:${userId}:`
  await rows(d1, 'UPDATE eg_task_cards SET archived_at = ?1 WHERE substr(task_key, 1, ?2) = ?3 AND task_key <> ?4 AND archived_at IS NULL RETURNING id', stamp, mine.length, mine, mine + week)
  await addHomeTask(d1 as never, { key: mine + week, kind: 'task', title: step.title, description: 'Your next step from "Your site this week".', href: step.href, assigneeId: userId }, stamp)
}
