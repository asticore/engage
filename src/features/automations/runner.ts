import { collectionRoute } from '@/admin/adminPaths'
import type { ReviewEngine } from '@/features/approval/handlers'
import { isApprovalCollection } from '@/features/approval/settings'
import { userLabel } from '@/features/approval/userLabel'
import { fillTemplate } from '@/features/email/renderTemplate'

import { recordSaved } from '@/features/timeSaved/store'
import type { SavedKind } from '@/features/timeSaved/model'
import { isBuiltInStep, nextRunAt, TAGGABLE, type AutomationStep, type SiteCheck } from './model'
import type { Finding } from './checks'
import { claimRun, claimSchedule, dueAutomations, getAutomation, PAUSE_AFTER, pruneRuns, readyRuns, recordResult, saveRun, setEnabled, startRun, waitingRuns, type Automation, type D1, type Run } from './store'
import { SetupError, type Writer, type Writing } from './writePost'

/**
 * Runs automations. The five-minute timer starts the schedules that are due and moves every ready run on; events and
 * approvals also give their own runs a push straight away. A run holds a lease while it works and saves after every
 * piece, so one that is cut off is picked up again, and two ticks never work on the same run.
 */

/** Longer than the slowest piece of work: a section of an article is up to three model calls of 90 seconds. */
const LEASE_MS = 10 * 60_000
const MAX_ATTEMPTS = 3
export { PAUSE_AFTER }

export type RunnerDeps = {
  timeZone: () => Promise<string>
  siteName: () => Promise<string>
  origin: () => string
  sendEmail: (args: { to: string; subject: string; text: string; html: string; template: string }) => Promise<unknown>
  addTask: (d1: D1, task: { key: string; kind: 'task'; title: string; description: string; href: string; assigneeId: number; dueDate?: string; createdBy?: number | null }, nowIso: string) => Promise<unknown>
  requestApproval: (engine: ReviewEngine, user: Record<string, unknown>, args: { collection: string; id: number; approverId: number | null; note: string }) => Promise<{ ok: true } | { ok: false; error: string }>
  writer: (draftKey: string, userId: string) => Promise<Writer>
  docHref: (collection: string, id: number) => Promise<string>
  syncGoals: (engine: ReviewEngine, d1: D1) => Promise<void>
  sendNotes: (engine: ReviewEngine, d1: D1, now: Date) => Promise<void>
  sendPush: (d1: D1, userId: number, message: { title: string; body: string; url?: string }) => Promise<{ ok: boolean; error?: string }>
  callWebhook: (webhookId: number, data: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>
  check: (engine: ReviewEngine, d1: D1, check: SiteCheck, now: Date) => Promise<Finding | null>
}

export const liveDeps: RunnerDeps = {
  timeZone: async () => (await (await import('@/features/site/details')).loadSiteDetails()).timezone || 'UTC',
  siteName: async () => {
    const details = (await (await import('@/features/site/details')).loadSiteDetails()) as { businessName?: unknown }
    return typeof details.businessName === 'string' ? details.businessName : ''
  },
  origin: () => process.env.SITE_URL?.replace(/\/+$/, '') ?? '',
  sendEmail: async (args) => (await import('@/features/email')).sendEmail(args),
  addTask: async (d1, task, nowIso) => (await import('@/features/taskboard/homeTasks')).addHomeTask(d1 as never, task, nowIso),
  requestApproval: async (engine, user, args) => {
    const [{ handleReviewPost }, { buildAdminContext }, { viewerFromContext }, { claimDocumentWrite }, { configuredSiteOrigin }] = await Promise.all([
      import('@/features/approval/handlers'),
      import('@/admin/auth'),
      import('@/features/approval/viewer'),
      import('@/features/approval/claim'),
      import('@/utilities/siteOrigin'),
    ])
    const viewer = viewerFromContext(await buildAdminContext(user))
    if (!viewer) return { ok: false, error: 'The person who made this automation is gone.' }
    const result = await handleReviewPost({ engine, viewer, origin: configuredSiteOrigin(), body: { collection: args.collection, id: args.id, action: 'submit', note: args.note || undefined, assignTo: args.approverId }, claim: claimDocumentWrite })
    if (result.status !== 200) return { ok: false, error: String(result.body.error ?? 'Approval could not be asked for.') }
    return { ok: true }
  },
  writer: async (draftKey, userId) => (await import('./writePost')).createWriter(draftKey, userId),
  docHref: async (collection, id) => {
    const [{ getAdminRoot }, { adminCollectionPath }] = await Promise.all([import('@/features/security/settings'), import('@/admin/adminPaths')])
    return `${adminCollectionPath(collection, await getAdminRoot())}/${id}`
  },
  sendNotes: async (engine, d1, now) => {
    await (await import('@/features/rewards/nudgeSend')).sendSiteNudges(engine as never, d1 as never, now)
  },
  syncGoals: async (engine, d1) => (await import('@/features/rewards/goalAutomations')).syncTeamGoals(engine, d1),
  sendPush: async (d1, userId, message) => (await import('./actions')).sendPushTo(d1, userId, message),
  callWebhook: async (webhookId, data) => (await import('./actions')).callWebhook(webhookId, data),
  check: async (engine, d1, check, now) => (await import('./checks')).runSiteCheck(engine, d1, check, now),
}

type Engine = ReviewEngine
type Options = { budgetMs?: number; writing?: boolean; deps?: Partial<RunnerDeps>; clock?: () => number }

export const refKeyOf = (collection: string, id: number): string => `${collection}:${id}`

/** Starts every schedule that is due. A schedule missed while the site was down runs once, not once per miss. */
export async function startDue(d1: D1, now: Date, timeZone: string): Promise<number> {
  let started = 0
  for (const automation of await dueAutomations(d1, now.toISOString())) {
    if (!(await claimSchedule(d1, automation, nextRunAt(automation.trigger, now, timeZone)?.toISOString() ?? null))) continue
    await startRun(d1, automation.id, { vars: {} }, now.toISOString())
    started += 1
  }
  return started
}

/** The whole timer job. */
export async function runAutomationsTick(engine: Engine, d1: D1, now: Date): Promise<{ started: number; moved: number }> {
  const started = await startDue(d1, now, await liveDeps.timeZone())
  const moved = await processRuns(engine, d1, now, { budgetMs: 120_000 })
  await pruneRuns(d1, now)
  return { started, moved }
}

/** Moves every ready run on until the time budget is spent. With `writing: false`, article writing is left for the timer. */
export async function processRuns(engine: Engine, d1: D1, now: Date, options: Options = {}): Promise<number> {
  const clock = options.clock ?? Date.now
  const stopAt = clock() + (options.budgetMs ?? 60_000)
  const deps = { ...liveDeps, ...options.deps }
  let moved = 0
  for (const run of await readyRuns(d1, now.toISOString())) {
    if (clock() >= stopAt) break
    const automation = await getAutomation(d1, run.automationId)
    if (options.writing === false && automation?.steps[run.step]?.type === 'write_post') continue
    const at = clock()
    if (!(await claimRun(d1, run.id, new Date(at).toISOString(), new Date(at + LEASE_MS).toISOString()))) continue
    if (run.status === 'running') run.attempts += 1
    await advance({ engine, d1, run, automation, deps, clock, stopAt, writing: options.writing !== false })
    moved += 1
  }
  return moved
}

/** What a finished step counts as for "time saved". Alt text is counted per picture inside its check, approvals save no time. */
function savedKind(step: AutomationStep): SavedKind | null {
  switch (step.type) {
    case 'send_email': return 'email'
    case 'create_task': return 'task'
    case 'write_post': return 'article'
    case 'send_push': return 'push'
    case 'publish':
    case 'unpublish':
    case 'add_tag': return 'change'
    case 'call_webhook': return 'webhook'
    case 'site_check': return step.check === 'alt_text' ? null : 'check'
    default: return null
  }
}

type Work = { engine: Engine; d1: D1; run: Run; automation: Automation | null; deps: RunnerDeps; clock: () => number; stopAt: number; writing: boolean }

async function advance(work: Work): Promise<void> {
  const { engine, d1, run, automation, deps, clock } = work
  const stamp = () => new Date(clock()).toISOString()
  const finish = async (status: 'done' | 'failed' | 'stopped', error = '') => {
    // The half-written text and any form answers are not kept once the run is over.
    const { fields: _fields, ...vars } = run.context.vars
    run.context = { vars, doc: run.context.doc, requesterId: run.context.requesterId, approverId: run.context.approverId }
    await saveRun(d1, { ...run, status, error, finishedAt: stamp() }, stamp())
  }
  if (!automation) return finish('stopped', 'The automation was deleted.')
  const owner = automation.createdBy ? await engine.findByID({ collection: 'users', id: automation.createdBy, depth: 0, overrideAccess: true }).catch((): null => null) : null
  try {
    // Runs act with the rights of the person who made the automation, so they stop when that person is no longer an admin.
    if (!owner || !Array.isArray(owner.roles) || !owner.roles.includes('admin')) throw new SetupError('The admin who made this automation has left or is no longer an admin. Open it and save it again to take it over.')
    if (run.attempts >= MAX_ATTEMPTS) throw new SetupError('It was cut off three times at the same step.')
    while (run.step < automation.steps.length) {
      const step = automation.steps[run.step]
      if (step.type === 'write_post' && !work.writing) return void (await saveRun(d1, { ...run, status: 'queued' }, stamp()))
      const result = await runStep(work, automation, step, owner)
      if (result === 'again') {
        // One piece of an article was written. Keep the lease and go on, or leave the rest for the next tick.
        run.attempts = 0
        if (clock() >= work.stopAt) return void (await saveRun(d1, { ...run, status: 'queued' }, stamp()))
        await saveRun(d1, { ...run, status: 'running' }, stamp(), { lockedUntil: new Date(clock() + LEASE_MS).toISOString() })
        continue
      }
      const saved = savedKind(step)
      if (saved) await recordSaved(d1, saved, 1, new Date(clock()))
      run.step += 1
      run.attempts = 0
      if (result === 'wait') return
      await saveRun(d1, { ...run, status: 'running' }, stamp(), { lockedUntil: new Date(clock() + LEASE_MS).toISOString() })
    }
    await finish('done')
    await recordResult(d1, automation.id, true)
    // A built-in run is not work anyone did, so it earns nothing.
    if (automation.createdBy && automation.steps.some((step) => !isBuiltInStep(step))) {
      try {
        const { awardUser } = await import('@/features/rewards/award')
        awardUser(engine, automation.createdBy, { action: 'automation.run', itemId: `automation-runs:${run.id}` })
      } catch {
        // A points problem must never mark a finished run as failed.
      }
    }
  } catch (error) {
    const message = (error instanceof Error ? error.message : 'Something went wrong.').slice(0, 500)
    run.attempts += 1
    // Only article writing is tried again: a repeat of the other steps could send an email or create a task twice.
    if (!(error instanceof SetupError) && automation.steps[run.step]?.type === 'write_post' && run.attempts < MAX_ATTEMPTS) return void (await saveRun(d1, { ...run, status: 'queued', error: message }, stamp()))
    await finish('failed', message)
    const failures = await recordResult(d1, automation.id, false)
    const paused = failures >= PAUSE_AFTER
    if (paused) await setEnabled(d1, automation.id, false, null, stamp())
    if (automation.createdBy && owner) {
      await deps
        .addTask(d1, { key: `automation-failed:${run.id}`, kind: 'task', title: `Automation ${paused ? 'switched off' : 'failed'}: ${automation.name}`.slice(0, 200), description: paused ? `It failed ${failures} times in a row, so it was switched off. Last problem: ${message}` : message, href: '/settings/automations', assigneeId: automation.createdBy }, stamp())
        .catch((): null => null)
    }
  }
}

async function runStep(work: Work, automation: Automation, step: AutomationStep, owner: Record<string, unknown>): Promise<'next' | 'again' | 'wait'> {
  const { engine, d1, run, deps, clock } = work
  const context = run.context
  const nowIso = new Date(clock()).toISOString()
  const ownerId = Number(owner.id)
  const doc = context.doc && isApprovalCollection(context.doc.collection) ? { collection: context.doc.collection, id: context.doc.id } : null

  /** The merge tags, worked out only by the steps that fill text in. */
  const values = async (): Promise<Record<string, string>> => ({
    ...context.vars,
    site_name: await deps.siteName(),
    date: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: await deps.timeZone() }).format(new Date(clock())),
    link: doc ? `${deps.origin()}${await deps.docHref(doc.collection, doc.id)}` : '',
  })
  const person = async (id: number | null | undefined): Promise<{ email: string } | null> => {
    if (!id) return null
    const user = await engine.findByID({ collection: 'users', id, depth: 0, overrideAccess: true }).catch((): null => null)
    return typeof user?.email === 'string' && user.email ? { email: user.email } : null
  }

  switch (step.type) {
    case 'weekly_note':
      await deps.sendNotes(engine, d1, new Date())
      return 'next'
    case 'weekly_goal':
      await deps.syncGoals(engine, d1)
      return 'next'
    case 'site_check': {
      const found = await deps.check(engine, d1, step.check, new Date(clock()))
      if (found) await deps.addTask(d1, { key: `automation:${run.id}:${run.step}`, kind: 'task', title: found.title.slice(0, 200), description: found.details.slice(0, 2000), href: found.href, assigneeId: ownerId, createdBy: automation.createdBy ?? null }, nowIso)
      return 'next'
    }
    case 'write_post': {
      const { writeNextPiece } = await import('./writePost')
      const writer = await deps.writer(`automation-run-${run.id}`, String(ownerId))
      const piece = await writeNextPiece({ step, state: (context.writing ?? {}) as Writing, runNumber: Math.max(1, automation.runCount), writer, engine: engine as never, user: owner })
      if (piece.done === false) {
        context.writing = piece.state
        return 'again'
      }
      delete context.writing
      context.doc = { collection: 'posts', id: piece.id }
      context.vars = { ...context.vars, title: piece.title }
      return 'next'
    }
    case 'request_approval': {
      if (!doc) throw new Error('There is no content to approve.')
      const current = await engine.findByID({ collection: doc.collection, id: doc.id, depth: 0, overrideAccess: true }).catch((): null => null)
      if (!current) throw new Error('The content was deleted before it could be approved.')
      if (current._status === 'published') return 'next'
      const ownerName = userLabel(owner)
      context.vars = { ...context.vars, requester: context.vars.requester || ownerName }
      context.requesterId = context.requesterId ?? ownerId
      // Wait first, then ask: an answer that comes back at once then always finds this run waiting.
      await saveRun(d1, { ...run, step: run.step + 1, attempts: 0, status: 'waiting' }, nowIso, { refKey: refKeyOf(doc.collection, doc.id) })
      if (current.reviewStatus !== 'in_review') {
        const asked = await deps.requestApproval(engine, owner, { ...doc, approverId: step.approverId, note: fillTemplate(step.note, await values()) })
        if (asked.ok === false) throw new Error(asked.error)
        const { afterReviewChange } = await import('./reviewSync')
        await afterReviewChange(engine as never, d1, doc.collection, doc.id, { action: 'submit', actorId: ownerId, actorName: ownerName, note: step.note })
      }
      return 'wait'
    }
    case 'create_task': {
      if (!step.assigneeId || !(await person(step.assigneeId))) throw new Error('The person this task is for has left. Pick someone else.')
      const filled = await values()
      const title = fillTemplate(step.title, filled).replace(/\s+/g, ' ').trim().slice(0, 200)
      const dueDate = step.dueDays === null ? undefined : new Date(clock() + step.dueDays * 86_400_000).toISOString().slice(0, 10)
      await deps.addTask(d1, { key: `automation:${run.id}:${run.step}`, kind: 'task', title: title || automation.name, description: fillTemplate(step.description, filled).slice(0, 2000), href: doc ? `${collectionRoute(doc.collection)}/${doc.id}` : '', assigneeId: step.assigneeId, createdBy: automation.createdBy ?? null, ...(dueDate ? { dueDate } : {}) }, nowIso)
      return 'next'
    }
    case 'send_email': {
      const to = step.to === 'custom' ? step.customTo : step.to === 'customer' ? context.vars.customer_email : step.to === 'member' ? (await person(Number(context.vars.user_id)))?.email : (await person(step.to === 'requester' ? context.requesterId : step.to === 'approver' ? context.approverId : step.personId))?.email
      if (!to) throw new Error(step.to === 'person' ? 'The person this email is for has left. Pick someone else.' : `There is no ${step.to} to email at this step.`)
      const filled = await values()
      const { textToHtml } = await import('@/features/email/renderTemplate')
      const text = fillTemplate(step.body, filled)
      const sent = (await deps.sendEmail({ to, subject: fillTemplate(step.subject, filled).replace(/[\r\n]+/g, ' '), text, html: textToHtml(text), template: 'automation' })) as { ok?: boolean; error?: string } | undefined
      if (sent && sent.ok === false) throw new Error(`The email was not sent: ${sent.error ?? 'unknown problem'}`)
      return 'next'
    }
    case 'publish': {
      if (!doc) throw new Error('There is no content to publish.')
      const current = await engine.findByID({ collection: doc.collection, id: doc.id, depth: 0, overrideAccess: true }).catch((): null => null)
      if (!current) throw new Error('The content was deleted before it could be published.')
      if (current._status === 'published') return 'next'
      // Something waiting on a person is never put live around them.
      if (current.reviewStatus === 'in_review' || current.reviewStatus === 'changes_requested') throw new Error('It is still waiting for approval, so it was not published.')
      await engine.update({ collection: doc.collection, id: doc.id, data: { _status: 'published', reviewStatus: 'none', reviewRequestedBy: null, reviewRequestedAt: null, reviewApprovals: [], reviewStep: 0 }, overrideAccess: true })
      return 'next'
    }
    case 'unpublish':
    case 'add_tag': {
      if (!doc) throw new Error('There is no content to change.')
      const current = await engine.findByID({ collection: doc.collection, id: doc.id, depth: 0, overrideAccess: true }).catch((): null => null)
      if (!current) throw new Error('The content was deleted before it could be changed.')
      if (step.type === 'unpublish') {
        if (current._status !== 'draft') await engine.update({ collection: doc.collection, id: doc.id, data: { _status: 'draft' }, overrideAccess: true })
        return 'next'
      }
      if (!TAGGABLE.includes(doc.collection)) throw new Error('Only posts and events have tags.')
      const tags = Array.isArray(current.tags) ? (current.tags as { name?: string }[]) : []
      if (!tags.some((t) => t.name?.toLowerCase() === step.tag.toLowerCase())) await engine.update({ collection: doc.collection, id: doc.id, data: { tags: [...tags, { name: step.tag }] }, overrideAccess: true })
      return 'next'
    }
    case 'send_push': {
      if (!step.personId || !(await person(step.personId))) throw new Error('The person this notification is for has left. Pick someone else.')
      const filled = await values()
      const sent = await deps.sendPush(d1, step.personId, { title: fillTemplate(step.title, filled), body: fillTemplate(step.body, filled), url: doc ? await deps.docHref(doc.collection, doc.id) : undefined })
      if (!sent.ok) throw new Error(sent.error ?? 'The notification was not sent.')
      return 'next'
    }
    case 'call_webhook': {
      const sent = await deps.callWebhook(step.webhookId ?? 0, { automation: automation.name, ...context.vars, ...(context.doc ?? {}) })
      if (!sent.ok) throw new Error(sent.error ?? 'The webhook was not called.')
      return 'next'
    }
  }
}

/** A review ended: runs waiting on that document go on (approved) or end (withdrawn). Returns how many are ready to go on. */
export async function resumeForReview(d1: D1, collection: string, id: number, result: 'approved' | 'withdrawn', by: { actorId: number | null; actorName: string; note?: string | null }, nowIso: string): Promise<number> {
  const runs = await waitingRuns(d1, refKeyOf(collection, id))
  let ready = 0
  for (const run of runs) {
    if (result === 'withdrawn') {
      await saveRun(d1, { ...run, status: 'stopped', error: 'The request for approval was withdrawn.', finishedAt: nowIso }, nowIso, { onlyWaiting: true })
      continue
    }
    run.context.vars = { ...run.context.vars, approver: by.actorName, note: by.note ?? '' }
    if (by.actorId) run.context.approverId = by.actorId
    // Someone may have stopped it a moment ago: a stopped run stays stopped.
    if (await saveRun(d1, { ...run, status: 'queued' }, nowIso, { onlyWaiting: true })) ready += 1
  }
  return ready
}
