import { collectionRoute } from '@/admin/adminPaths'
import { approversFor, primaryApprovers } from '@/features/approval/approvers'
import { sectionKeyOf } from '@/features/approval/sections'
import { activeWorkflowFor, APPROVAL_SINGULAR, isApprovalCollection, loadApprovalSettings, type ApprovalCollection } from '@/features/approval/settings'
import { parseStatus, parseStoredReview, type ReviewAction } from '@/features/approval/stateMachine'
import { userLabel } from '@/features/approval/userLabel'
import { addHomeTask, getTaskByKey, setTaskDone } from '@/features/taskboard/homeTasks'

import { dispatchAutomationEvent } from './events'
import { processRuns, resumeForReview } from './runner'
import type { D1 } from './store'

/**
 * Keeps the task list and the automations in step with content reviews. A document waiting for approval has one open
 * task per person asked; every other approval task for it is closed. Called after each review step and after a save
 * that changes a review, so the list is right however the document moved.
 */

type EngineLike = {
  find: (args: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>> }>
  findByID: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>
  findGlobal: (args: { slug: string; depth?: number; overrideAccess?: boolean }) => Promise<unknown>
}

/** One review can wait on many people; past this only the first ones get a task (everyone still sees the queue). */
const MAX_TASKS = 20

const relationId = (value: unknown): number | null => {
  const id = Number(typeof value === 'object' && value !== null ? (value as { id?: unknown }).id : value)
  return Number.isInteger(id) && id > 0 ? id : null
}
const titleOf = (doc: Record<string, unknown>, fallback: string): string => [doc.title, doc.name].map((v) => (typeof v === 'string' ? v.trim() : '')).find(Boolean) ?? fallback

const personName = async (engine: EngineLike, id: number | null): Promise<string> => {
  if (id === null) return ''
  const user = await engine.findByID({ collection: 'users', id, depth: 0, overrideAccess: true }).catch((): null => null)
  return userLabel(user)
}

export const taskPrefix = (collection: string, id: number): string => `approval:${collection}:${id}:`

async function openApprovalTasks(d1: D1, prefix: string): Promise<{ id: number; key: string }[]> {
  // substr, not LIKE: a key holds no wildcard this way.
  const { results } = await d1
    .prepare("SELECT k.id AS id, k.task_key AS task_key FROM eg_task_cards k WHERE k.kind = 'approval' AND substr(k.task_key, 1, ?1) = ?2 AND k.archived_at IS NULL AND k.column_id <> COALESCE((SELECT c.id FROM eg_task_columns c WHERE c.board_id = k.board_id ORDER BY c.position DESC, c.id DESC LIMIT 1), 0)")
    .bind(prefix.length, prefix)
    .all<{ id: number; task_key: string }>()
  return results.map((r) => ({ id: Number(r.id), key: String(r.task_key) }))
}

/** Opens a task for each person asked, and closes the ones no longer waiting on anyone. */
export async function syncApprovalTasks(engine: EngineLike, d1: D1, collection: ApprovalCollection, id: number, nowIso: string): Promise<void> {
  const prefix = taskPrefix(collection, id)
  const doc = await engine.findByID({ collection, id, depth: 0, overrideAccess: true }).catch((): null => null)
  const wanted = new Map<string, number>()
  if (doc && parseStatus(doc.reviewStatus) === 'in_review' && !doc.deletedAt) {
    const settings = await loadApprovalSettings(engine as never)
    const workflow = activeWorkflowFor(settings, collection)
    const requesterId = relationId(doc.reviewRequestedBy)
    const step = Math.max(0, Math.floor(Number(doc.reviewStep)) || 0)
    const stored = parseStoredReview(doc.reviewApprovals)
    const approved = new Set(stored.approvals.map((a) => a.userId))
    let ids: number[]
    if (stored.assignee) ids = [stored.assignee.userId]
    else {
      const section = workflow && Object.keys(workflow.sectionRoutes ?? {}).length > 0 ? await sectionKeyOf(engine, collection, doc) : null
      const people = await approversFor({ engine, settings, collection, workflow, step, requesterId, section })
      ids = primaryApprovers(people, workflow, step, requesterId, section).map((p) => p.id)
    }
    const stamp = Date.parse(String(doc.reviewRequestedAt ?? '')) || 0
    const title = titleOf(doc, `${APPROVAL_SINGULAR[collection]} ${id}`)
    const requester = await personName(engine, requesterId)
    for (const personId of ids.filter((p) => !approved.has(p)).slice(0, MAX_TASKS)) {
      const key = `${prefix}${stamp}:${step}:${personId}`
      wanted.set(key, personId)
      const existing = await getTaskByKey(d1 as never, key)
      const cardId = await addHomeTask(
        d1 as never,
        {
          key,
          kind: 'approval',
          title: `Approve ${APPROVAL_SINGULAR[collection]}: ${title}`.slice(0, 200),
          description: requester ? `${requester} asked for approval.` : '',
          href: `${collectionRoute(collection)}/${id}`,
          assigneeId: personId,
          meta: { collection, docId: id, requestedBy: requesterId, requesterName: requester },
          createdBy: requesterId,
        },
        nowIso,
      )
      // The same person can be asked again in one round (an edit cleared their approval): open their task again.
      if (existing && cardId) await setTaskDone(d1 as never, cardId, false, nowIso)
    }
  }
  for (const task of await openApprovalTasks(d1, prefix)) if (!wanted.has(task.key)) await setTaskDone(d1 as never, task.id, true, nowIso)
}

export type ReviewOutcome = { action: ReviewAction | 'saved' | 'published'; status?: string; published?: boolean; actorId: number | null; actorName: string; note?: string | null }

/** Everything that follows a review step: tasks, waiting automations, and automations started by the step. Best effort: it never fails the step. */
export async function afterReviewChange(engine: EngineLike, d1: D1, collection: string, id: number, outcome: ReviewOutcome, now = new Date()): Promise<void> {
  if (!isApprovalCollection(collection)) return
  const nowIso = now.toISOString()
  try {
    await syncApprovalTasks(engine, d1, collection, id, nowIso)
  } catch (error) {
    console.error('approval tasks could not be updated', error)
  }
  try {
    const finished = outcome.published === true || outcome.status === 'approved'
    const doc = await engine.findByID({ collection, id, depth: 0, overrideAccess: true }).catch((): null => null)
    const data = { id, collection, title: doc ? titleOf(doc, '') : '', note: outcome.note ?? '' }
    let started = 0
    if (finished) {
      started += await resumeForReview(d1, collection, id, 'approved', outcome, nowIso)
      if (outcome.action === 'approve') started += await dispatchAutomationEvent(d1, 'review.approved', { ...data, approver: outcome.actorName, approverId: outcome.actorId }, now)
    } else if (outcome.action === 'withdraw') {
      await resumeForReview(d1, collection, id, 'withdrawn', outcome, nowIso)
    } else if (outcome.action === 'submit') {
      started += await dispatchAutomationEvent(d1, 'review.requested', { ...data, requester: outcome.actorName, requesterId: outcome.actorId }, now)
    } else if (outcome.action === 'request_changes') {
      const requesterId = doc ? relationId(doc.reviewRequestedBy) : null
      if (requesterId !== null) {
        await addHomeTask(d1 as never, { key: `changes:${collection}:${id}:${now.getTime()}`, kind: 'task', title: `Make changes to ${data.title || `${APPROVAL_SINGULAR[collection]} ${id}`}`.slice(0, 200), description: `${outcome.actorName} asked for changes: ${data.note}`.slice(0, 2000), href: `${collectionRoute(collection)}/${id}`, assigneeId: requesterId, createdBy: outcome.actorId }, nowIso)
      }
      started += await dispatchAutomationEvent(d1, 'review.changes_requested', { ...data, approver: outcome.actorName, approverId: outcome.actorId, requesterId }, now)
    }
    if (started > 0) await processRuns(engine as never, d1, now, { budgetMs: 15_000, writing: false })
  } catch (error) {
    console.error('automations could not follow a review step', error)
  }
}
