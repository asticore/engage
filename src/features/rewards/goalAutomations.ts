/**
 * Each weekly goal is a built-in automation, on by default, and each picked goal is a task on the person's list.
 * Turning an automation off (or deleting it) stops that goal being offered; a deleted one is not added again.
 */

import { nextRunAt } from '@/features/automations/model'
import { listAutomations, saveAutomation, type D1 } from '@/features/automations/store'
import { loadSiteDetails } from '@/features/site/details'
import { addHomeTask, firstAdminId, getTaskByKey, setTaskDone } from '@/features/taskboard/homeTasks'
import { UI_STRING_SOURCE } from '@/features/uiStrings/keys'

import { GOAL_KEYS, GOAL_RULES, isFinished, type Can, type GoalKey, type GoalWeek } from './goals'

/** One row per goal in `eg_engage_meta`, so each automation is added once, also when two requests arrive together. */
const MARK = 'rewards_goal_automation:'

const rows = async <T>(d1: D1, sql: string, ...args: unknown[]): Promise<T[]> => (await d1.prepare(sql).bind(...args).all<T>()).results

/** Adds the goal automations this site has never had. */
export async function ensureGoalAutomations(d1: D1, now: Date = new Date()): Promise<void> {
  const had = new Set((await rows<{ key: string }>(d1, 'SELECT key FROM eg_engage_meta WHERE substr(key, 1, ?1) = ?2', MARK.length, MARK)).map((row) => row.key.slice(MARK.length)))
  const missing = GOAL_KEYS.filter((key) => !had.has(key))
  if (missing.length === 0) return
  const owner = await firstAdminId(d1 as never)
  if (owner === null) return
  const trigger = { kind: 'schedule', every: 'week', weekday: 1, day: 1, time: '09:00' } as const
  const next = nextRunAt(trigger, now, (await loadSiteDetails()).timezone || 'UTC')?.toISOString() ?? null
  for (const goal of missing) {
    const claimed = await rows(d1, "INSERT INTO eg_engage_meta (key, value) VALUES (?1, '1') ON CONFLICT (key) DO NOTHING RETURNING key", MARK + goal)
    if (claimed.length === 0) continue
    try {
      await saveAutomation(d1, { name: `Weekly goal: ${UI_STRING_SOURCE[GOAL_RULES[goal].label]}`, enabled: true, trigger, steps: [{ type: 'weekly_goal', goal }] }, next, owner, now.toISOString())
    } catch (error) {
      await rows(d1, 'DELETE FROM eg_engage_meta WHERE key = ?1 RETURNING key', MARK + goal)
      throw error
    }
  }
}

/** The goals whose automation is switched on. */
export async function offeredGoals(d1: D1): Promise<Set<GoalKey>> {
  return new Set((await listAutomations(d1)).filter((a) => a.enabled).flatMap((a) => a.steps.flatMap((step) => (step.type === 'weekly_goal' ? [step.goal] : []))))
}

/** Puts the week's goals on the person's task list, ticks off the finished ones and puts away earlier weeks. */
export async function syncGoalTasks(d1: D1, userId: number, week: GoalWeek, now: Date = new Date()): Promise<void> {
  const tasks = d1 as never
  const stamp = now.toISOString()
  const mine = `goal:${userId}:`
  const thisWeek = `${mine}${week.week}:`
  // Put away, not left to pile up as unfinished work.
  await rows(d1, 'UPDATE eg_task_cards SET archived_at = ?1 WHERE substr(task_key, 1, ?2) = ?3 AND substr(task_key, 1, ?4) <> ?5 AND archived_at IS NULL RETURNING id', stamp, mine.length, mine, thisWeek.length, thisWeek)
  for (const goal of week.goals) {
    const key = thisWeek + goal.key
    await addHomeTask(tasks, { key, kind: 'task', title: UI_STRING_SOURCE[GOAL_RULES[goal.key].label], description: "One of this week's goals.", href: goal.path, assigneeId: userId }, stamp)
    if (!isFinished(goal)) continue
    const card = await getTaskByKey(tasks, key)
    if (card) await setTaskDone(tasks, card.id, true, stamp, userId)
  }
}

/** What a person can do a goal about. No goal to publish a post while the blog is off. */
export const goalRights = (can: Can, blog: boolean): Can => (collection, action) => (collection !== 'posts' || blog) && can(collection, action)

/** The Monday timer: picks the week's goals and adds the tasks for everyone on the team who has the game layer on. */
export async function syncTeamGoals(engine: unknown, d1: D1): Promise<void> {
  const [{ listPeople }, { buildAdminContext }, { attachCustomRole }, { readFeatureFlags }, { loadGoals }] = await Promise.all([
    import('@/features/taskboard/store'),
    import('@/admin/auth'),
    import('@/features/roles/customRoleCache'),
    import('@/components/admin/shared/resolveEntities'),
    import('./goalStore'),
  ])
  const flags = await readFeatureFlags(engine as never)
  const users = engine as { findByID: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null> }
  for (const person of await listPeople(d1 as never)) {
    const found = await users.findByID({ collection: 'users', id: person.id, depth: 0, overrideAccess: true }).catch((): null => null)
    if (!found) continue
    const user = await attachCustomRole(engine as never, found as never)
    const context = await buildAdminContext(user)
    await loadGoals(user as never, context.isAdmin, goalRights(context.can as unknown as Can, Boolean(flags.blog)))
  }
}
