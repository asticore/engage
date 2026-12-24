import { notificationValues, isNotificationTrigger } from '@/features/notifications/triggers'

import { conditionsMet, isAutomationEvent, type AutomationEvent } from './model'
import { automationsForEvent, runsSince, startRun, type D1, type RunContext } from './store'

/** One automation starts at most this many runs an hour from events, so a flood of events cannot flood people. */
export const MAX_EVENT_RUNS_PER_HOUR = 100

const text = (value: unknown): string => (typeof value === 'string' ? value.slice(0, 2000) : typeof value === 'number' ? String(value) : '')
const positive = (value: unknown): number | undefined => (Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : undefined)

/** What a run keeps of an event: the merge tag values and which document it is about. Never the whole document. */
export function contextFor(event: AutomationEvent, data: Record<string, unknown>): RunContext {
  if (event.startsWith('content.') || event.startsWith('review.')) {
    const id = positive(data.id)
    const collection = text(data.collection)
    const requesterId = positive(data.requesterId)
    const approverId = positive(data.approverId)
    return {
      vars: { title: text(data.title), requester: text(data.requester), approver: text(data.approver), note: text(data.note) },
      ...(id && collection ? { doc: { collection, id } } : {}),
      ...(requesterId ? { requesterId } : {}),
      ...(approverId ? { approverId } : {}),
    }
  }
  if (!isNotificationTrigger(event)) return { vars: {} }
  const values = notificationValues(event, data, '')
  return { vars: Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'site_name').map(([key, value]) => [key, value.slice(0, 5000)])) }
}

/** Queues a run of every switched-on automation this event starts. Returns how many. */
export async function dispatchAutomationEvent(d1: D1, event: string, data: Record<string, unknown>, now = new Date()): Promise<number> {
  if (!isAutomationEvent(event)) return 0
  let started = 0
  for (const automation of await automationsForEvent(d1, event)) {
    if (automation.trigger.kind !== 'event') continue
    if (automation.trigger.collection && automation.trigger.collection !== data.collection) continue
    const context = contextFor(event, data)
    if (!conditionsMet(automation.trigger.conditions, context.vars)) continue
    // A document that was created already live has nothing to approve.
    if (event === 'content.created' && data.status === 'published' && automation.steps.some((s) => s.type === 'request_approval')) continue
    if ((await runsSince(d1, automation.id, new Date(now.getTime() - 3_600_000).toISOString())) >= MAX_EVENT_RUNS_PER_HOUR) continue
    await startRun(d1, automation.id, context, now.toISOString())
    started += 1
  }
  return started
}

/** The live wiring, called after the response next to the notifications. Never throws. */
export async function automateEvent(event: string, data: Record<string, unknown>): Promise<void> {
  if (!isAutomationEvent(event)) return
  try {
    const { resolveD1Binding } = await import('@/cms/db/connect')
    const d1 = (await resolveD1Binding()) as unknown as D1
    if ((await dispatchAutomationEvent(d1, event, data)) === 0) return
    const [{ getEngine }, { processRuns }] = await Promise.all([import('@/engine'), import('./runner')])
    await processRuns((await getEngine()) as never, d1, new Date(), { budgetMs: 15_000, writing: false })
  } catch (error) {
    // Best effort here; anything queued is picked up by the timer.
    console.error('automations could not follow an event', error)
  }
}
