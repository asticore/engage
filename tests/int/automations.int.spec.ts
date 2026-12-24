// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { resetApprovalSettingsCacheForTests } from '@/features/approval/settings'
import { handleReviewPost, type ReviewEngine } from '@/features/approval/handlers'
import { dispatchAutomationEvent, MAX_EVENT_RUNS_PER_HOUR } from '@/features/automations/events'
import { automationSentence, blankStep, nextRunAt, parseAutomation, tagsFor, type AutomationInput, type AutomationStep, type AutomationTrigger } from '@/features/automations/model'
import { RECIPES } from '@/features/automations/recipes'
import { afterReviewChange, syncApprovalTasks } from '@/features/automations/reviewSync'
import { PAUSE_AFTER, processRuns, startDue, type RunnerDeps } from '@/features/automations/runner'
import * as store from '@/features/automations/store'
import { readHomeCards } from '@/features/taskboard/homeTasks'
import { up as automationsUp } from '@/migrations/20270417_100000_automations'
import { up as homeTasksUp } from '@/migrations/20270416_100000_home_tasks'

vi.mock('@/features/approval/notify', async (original) => ({
  ...(await original<typeof import('@/features/approval/notify')>()),
  notifyAsked: vi.fn(async () => undefined),
  notifyRequester: vi.fn(async () => undefined),
  notifySubmitted: vi.fn(async () => undefined),
}))

const ADMIN = 1
const EDITOR = 2
const SAM = 3
const daily: AutomationTrigger = { kind: 'schedule', every: 'day', weekday: 1, day: 1, time: '09:00' }
const task: AutomationStep = { type: 'create_task', title: 'Check {{site_name}}', description: '', assigneeId: ADMIN, dueDays: 2 }
const input = (over: Partial<AutomationInput> = {}): AutomationInput => ({ name: 'Test', enabled: true, trigger: daily, steps: [task], ...over })
const at = (iso: string) => new Date(iso)

/** The real tables in memory. */
async function database() {
  const raw = new DatabaseSync(':memory:')
  const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
  const db = { run: async (q: unknown) => raw.exec(text(q)), all: async (q: unknown) => raw.prepare(text(q)).all() }
  await homeTasksUp({ db } as never)
  await automationsUp({ db } as never)
  await automationsUp({ db } as never)
  const d1: store.D1 = {
    prepare: (query) => ({
      bind: (...args) => ({
        all: async <T,>() => ({ results: raw.prepare(query).all(...(args as never[])) as T[] }),
        run: async () => {
          const r = raw.prepare(query).run(...(args as never[]))
          return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }
        },
      }),
    }),
  }
  return { raw, d1 }
}

type Doc = Record<string, unknown>
/** Just enough of the engine: users, posts, flows and the security settings. */
function fakeEngine(over: { flows?: Doc[]; approval?: Doc } = {}) {
  const data: Record<string, Doc[]> = {
    users: [
      { id: ADMIN, name: 'Ada', email: 'ada@x.test', roles: ['admin'] },
      { id: EDITOR, name: 'Ed', email: 'ed@x.test', roles: ['author'] },
      { id: SAM, displayName: 'Sam', email: 'sam@x.test', roles: ['admin'] },
    ],
    posts: [{ id: 5, title: 'Hello', _status: 'draft', reviewStatus: 'none' }],
    'approval-workflows': over.flows ?? [],
  }
  const updates: Doc[] = []
  const engine = {
    find: async ({ collection, page }: { collection: string; page?: number }) => ({ docs: (page ?? 1) > 1 ? [] : (data[collection] ?? []), hasNextPage: false }),
    findByID: async ({ collection, id }: { collection: string; id: number }) => data[collection]?.find((d) => d.id === Number(id)) ?? null,
    findGlobal: async () => ({ approval: { enabled: true, ...over.approval } }),
    update: async ({ collection, id, data: patch }: { collection: string; id: number; data: Doc }) => {
      updates.push(patch)
      return Object.assign(data[collection].find((d) => d.id === Number(id))!, patch)
    },
    create: async ({ data: doc }: { data: Doc }) => doc,
  }
  return { engine: engine as unknown as ReviewEngine, data, updates, post: data.posts[0] }
}

function fakeDeps(over: Partial<RunnerDeps> = {}) {
  const emails: { to: string; subject: string; text: string }[] = []
  const deps: Partial<RunnerDeps> = {
    timeZone: async () => 'UTC',
    siteName: async () => 'Acme',
    origin: () => 'https://acme.test',
    docHref: async (collection, id) => `/admin/${collection}/${id}`,
    sendEmail: async ({ to, subject, text }) => void emails.push({ to, subject, text }),
    ...over,
  }
  return { deps, emails }
}
const NOW = at('2027-04-20T09:00:00.000Z')
const clock = () => NOW.getTime()
const tasksOf = async (d1: store.D1) => (await readHomeCards(d1 as never)) ?? []
const viewer = (id: number, name: string, isAdmin: boolean) => ({ id, name, email: `${name}@x.test`, isAdmin, can: () => true })

beforeEach(() => resetApprovalSettingsCacheForTests())

describe('automation rules', () => {
  it('has twenty-one recipes, and every flow recipe saves as it is', () => {
    expect(RECIPES).toHaveLength(21)
    expect(new Set(RECIPES.map((r) => r.key)).size).toBe(21)
    for (const recipe of RECIPES) {
      if (recipe.kind === 'flow') expect(parseAutomation(recipe.build(ADMIN)), recipe.key).toMatchObject({ ok: true })
    }
  })
  it('emails the customer only after a paid order', () => {
    const email: AutomationStep = { type: 'send_email', to: 'customer', personId: null, customTo: '', subject: 's', body: 'b' }
    expect(parseAutomation(input({ steps: [email] }))).toMatchObject({ ok: false })
    expect(parseAutomation(input({ trigger: { kind: 'event', event: 'order.paid', collection: '' }, steps: [email] }))).toMatchObject({ ok: true })
  })
  it.each([
    ['no name', { name: ' ' }, /name/],
    ['no steps', { steps: [] }, /at least one step/],
    ['too many steps', { steps: Array(11).fill(task) }, /up to 10/],
    ['a bad time', { trigger: { ...daily, time: '25:00' } }, /time/],
    ['an unknown event', { trigger: { kind: 'event', event: 'site.deleted', collection: '' } }, /starts it/],
    ['approval with no content', { steps: [blankStep('request_approval')] }, /no content to approve/],
    ['publish with no content', { steps: [{ type: 'publish' }] }, /no content to publish/],
    ['writing after an event', { trigger: { kind: 'event', event: 'content.published', collection: 'posts' }, steps: [{ ...blankStep('write_post'), topics: ['x'] }] }, /not after an event/],
    ['approval of something already approved', { trigger: { kind: 'event', event: 'review.approved', collection: '' }, steps: [blankStep('request_approval')] }, /only a new draft/],
    ['two addresses in one', { steps: [{ type: 'send_email', to: 'custom', customTo: 'a@x.test,b@x.test', subject: 's', body: 'b' }] }, /valid email/],
  ] as const)('refuses %s', (_name, over, message) => {
    const result = parseAutomation({ ...input(), ...over })
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(message)
  })
  it('works out the next time in the site time zone, across clock changes and short months', () => {
    expect(nextRunAt(daily, at('2027-01-10T09:00:00Z'), 'UTC')?.toISOString()).toBe('2027-01-11T09:00:00.000Z')
    // London goes to summer time on 28 March 2027: 09:00 there is 08:00 UTC from then on.
    expect(nextRunAt(daily, at('2027-03-27T10:00:00Z'), 'Europe/London')?.toISOString()).toBe('2027-03-28T08:00:00.000Z')
    const monthly: AutomationTrigger = { ...daily, every: 'month', day: 31 }
    expect(nextRunAt(monthly, at('2027-02-01T00:00:00Z'), 'UTC')?.toISOString()).toBe('2027-02-28T09:00:00.000Z')
    expect(nextRunAt({ ...daily, every: 'week', weekday: 1 }, at('2027-04-20T00:00:00Z'), 'UTC')?.toISOString()).toBe('2027-04-26T09:00:00.000Z')
    expect(nextRunAt({ kind: 'manual' }, NOW, 'UTC')).toBeNull()
  })
  it('says what an automation does in one sentence and offers only tags that will be filled', () => {
    expect(automationSentence(input({ steps: [{ type: 'request_approval', approverId: SAM, note: '' }] }), [{ id: SAM, name: 'Sam' }])).toBe('Every day at 09:00: ask Sam to approve it, then put it live.')
    expect(tagsFor(daily, [task], 1).map((t) => t.tag)).toEqual(['site_name', 'date'])
    expect(tagsFor(daily, [blankStep('write_post'), task], 1).map((t) => t.tag)).toContain('title')
  })
})

describe('running automations', () => {
  it('starts a due schedule once, moves it on, and creates the task', async () => {
    const { d1 } = await database()
    const { engine } = fakeEngine()
    const id = (await store.saveAutomation(d1, input(), '2027-04-20T09:00:00.000Z', ADMIN, NOW.toISOString()))!
    expect(await startDue(d1, NOW, 'UTC')).toBe(1)
    expect(await startDue(d1, NOW, 'UTC')).toBe(0)
    expect((await store.getAutomation(d1, id))?.nextRunAt).toBe('2027-04-21T09:00:00.000Z')
    expect(await processRuns(engine, d1, NOW, { deps: fakeDeps().deps, clock })).toBe(1)
    expect(await tasksOf(d1)).toMatchObject([{ title: 'Check Acme', assigneeId: ADMIN, dueDate: '2027-04-22', done: false }])
    expect((await store.recentRuns(d1))[0].status).toBe('done')
  })
  it('fills an email from the event and keeps line breaks out of the subject', async () => {
    const { d1 } = await database()
    const { engine } = fakeEngine()
    const { deps, emails } = fakeDeps()
    await store.saveAutomation(d1, input({ trigger: { kind: 'event', event: 'content.published', collection: 'posts' }, steps: [{ type: 'send_email', to: 'person', personId: SAM, customTo: '', subject: 'Live: {{title}}', body: 'See {{link}}' }] }), null, ADMIN, NOW.toISOString())
    expect(await dispatchAutomationEvent(d1, 'content.published', { id: 5, collection: 'pages', title: 'Not a post' }, NOW)).toBe(0)
    expect(await dispatchAutomationEvent(d1, 'content.published', { id: 5, collection: 'posts', title: 'Hel\nlo' }, NOW)).toBe(1)
    await processRuns(engine, d1, NOW, { deps, clock })
    expect(emails).toEqual([{ to: 'sam@x.test', subject: 'Live: Hel lo', text: 'See https://acme.test/admin/posts/5' }])
  })
  it('stops a flood of events', async () => {
    const { d1 } = await database()
    await store.saveAutomation(d1, input({ trigger: { kind: 'event', event: 'form.submitted', collection: '' } }), null, ADMIN, NOW.toISOString())
    let started = 0
    for (let i = 0; i < MAX_EVENT_RUNS_PER_HOUR + 5; i += 1) started += await dispatchAutomationEvent(d1, 'form.submitted', {}, NOW)
    expect(started).toBe(MAX_EVENT_RUNS_PER_HOUR)
  })
  it('will not act for someone who is no longer an admin, and switches off after repeated failures', async () => {
    const { d1 } = await database()
    const { engine } = fakeEngine()
    const id = (await store.saveAutomation(d1, input({ trigger: { kind: 'manual' } }), null, EDITOR, NOW.toISOString()))!
    for (let i = 0; i < PAUSE_AFTER; i += 1) {
      await store.startRun(d1, id, { vars: {} }, NOW.toISOString())
      await processRuns(engine, d1, NOW, { deps: fakeDeps().deps, clock })
    }
    expect((await store.recentRuns(d1)).map((r) => r.status)).toEqual(Array(PAUSE_AFTER).fill('failed'))
    expect((await store.getAutomation(d1, id))?.enabled).toBe(false)
    expect((await tasksOf(d1)).map((t) => t.title)).toContain('Automation switched off: Test')
  })
  it('marks a failing one, retries the same run, and clears the mark when turned off', async () => {
    const { d1 } = await database()
    const { engine } = fakeEngine()
    const id = (await store.saveAutomation(d1, input({ trigger: { kind: 'manual' } }), null, EDITOR, NOW.toISOString()))!
    const runId = await store.startRun(d1, id, { vars: { title: 'Kept' } }, NOW.toISOString())
    await processRuns(engine, d1, NOW, { deps: fakeDeps().deps, clock })
    expect(await store.countFailing(d1)).toBe(1)
    expect(await store.retryRun(d1, id, NOW.toISOString())).toBe(true)
    expect(await store.readyRuns(d1, NOW.toISOString())).toMatchObject([{ id: runId, context: { vars: { title: 'Kept' } } }])
    expect(await store.retryRun(d1, id, NOW.toISOString())).toBe(false)
    await store.setEnabled(d1, id, false, null, NOW.toISOString())
    await store.clearFailures(d1, id)
    expect(await store.countFailing(d1)).toBe(0)
  })
  it('gives up on a run that keeps being cut off', async () => {
    const { d1, raw } = await database()
    const { engine } = fakeEngine()
    const id = (await store.saveAutomation(d1, input({ trigger: { kind: 'manual' } }), null, ADMIN, NOW.toISOString()))!
    await store.startRun(d1, id, { vars: {} }, NOW.toISOString())
    raw.exec("UPDATE eg_automation_runs SET status = 'running', attempts = 2, locked_until = '2027-04-20T08:00:00.000Z'")
    await processRuns(engine, d1, NOW, { deps: fakeDeps().deps, clock })
    expect((await store.recentRuns(d1))[0]).toMatchObject({ status: 'failed', error: 'It was cut off three times at the same step.' })
  })
  it('leaves a run another tick is working on alone', async () => {
    const { d1 } = await database()
    const id = (await store.saveAutomation(d1, input({ trigger: { kind: 'manual' } }), null, ADMIN, NOW.toISOString()))!
    const runId = await store.startRun(d1, id, { vars: {} }, NOW.toISOString())
    expect(await store.claimRun(d1, runId, NOW.toISOString(), '2027-04-20T09:04:00.000Z')).toBe(true)
    expect(await store.claimRun(d1, runId, NOW.toISOString(), '2027-04-20T09:04:00.000Z')).toBe(false)
    expect(await store.readyRuns(d1, NOW.toISOString())).toEqual([])
  })
  it('never publishes something a person still has to approve', async () => {
    const { d1 } = await database()
    const { engine, post, updates } = fakeEngine()
    post.reviewStatus = 'in_review'
    await store.saveAutomation(d1, input({ trigger: { kind: 'event', event: 'content.created', collection: '' }, steps: [{ type: 'publish' }] }), null, ADMIN, NOW.toISOString())
    await dispatchAutomationEvent(d1, 'content.created', { id: 5, collection: 'posts' }, NOW)
    await processRuns(engine, d1, NOW, { deps: fakeDeps().deps, clock })
    expect((await store.recentRuns(d1))[0].status).toBe('failed')
    expect(updates).toEqual([])
  })
})

describe('approval from the task list', () => {
  const askSam = input({ trigger: { kind: 'event', event: 'content.created', collection: 'posts' }, steps: [{ type: 'request_approval', approverId: SAM, note: 'Please check {{title}}' }, { type: 'send_email', to: 'approver', personId: null, customTo: '', subject: 'Thanks {{approver}}', body: '{{title}}' }] })

  /** The real review handler in place of the live wiring. */
  const asking = (d1: store.D1): Partial<RunnerDeps> => ({
    requestApproval: async (engine, user, args) => {
      const result = await handleReviewPost({ engine, viewer: viewer(Number(user.id), String(user.name), true) as never, origin: 'https://acme.test', body: { collection: args.collection, id: args.id, action: 'submit', note: args.note, assignTo: args.approverId } })
      return result.status === 200 ? { ok: true } : { ok: false, error: String(result.body.error) }
    },
    docHref: async () => '/x',
    addTask: async (_d1, t, nowIso) => (await import('@/features/taskboard/homeTasks')).addHomeTask(d1 as never, t, nowIso),
  })

  it('a new draft gives the approver a task; approving it puts it live, closes the task and goes on with the run', async () => {
    const { d1 } = await database()
    const { engine, post } = fakeEngine()
    const { deps, emails } = fakeDeps(asking(d1))
    await store.saveAutomation(d1, askSam, null, ADMIN, NOW.toISOString())
    await dispatchAutomationEvent(d1, 'content.created', { id: 5, collection: 'posts', title: 'Hello', status: 'draft' }, NOW)
    await processRuns(engine, d1, NOW, { deps, clock })
    expect(post.reviewStatus).toBe('in_review')
    expect((await store.recentRuns(d1))[0].status).toBe('waiting')
    expect(await tasksOf(d1)).toMatchObject([{ title: 'Approve post: Hello', kind: 'approval', assigneeId: SAM, done: false, meta: { collection: 'posts', docId: 5 } }])

    const answer = await handleReviewPost({ engine, viewer: viewer(SAM, 'Sam', true) as never, origin: 'https://acme.test', body: { collection: 'posts', id: 5, action: 'approve', alsoPublish: true } })
    expect(answer.body).toMatchObject({ published: true })
    expect(post._status).toBe('published')
    // The email step runs with the live wiring inside afterReviewChange, so only queue it here and move it on with the fakes.
    const { resumeForReview } = await import('@/features/automations/runner')
    await syncApprovalTasks(engine as never, d1, 'posts', 5, NOW.toISOString())
    expect(await resumeForReview(d1, 'posts', 5, 'approved', { actorId: SAM, actorName: 'Sam' }, NOW.toISOString())).toBe(1)
    await processRuns(engine, d1, NOW, { deps, clock })
    expect(emails).toEqual([{ to: 'sam@x.test', subject: 'Thanks Sam', text: 'Hello' }])
    expect((await store.recentRuns(d1))[0].status).toBe('done')
    expect((await tasksOf(d1)).every((t) => t.done)).toBe(true)
  })
  it('asking for changes gives the writer a task and keeps the run waiting; withdrawing ends it', async () => {
    const { d1 } = await database()
    const { engine, post } = fakeEngine()
    const { deps } = fakeDeps(asking(d1))
    await store.saveAutomation(d1, askSam, null, ADMIN, NOW.toISOString())
    await dispatchAutomationEvent(d1, 'content.created', { id: 5, collection: 'posts', title: 'Hello', status: 'draft' }, NOW)
    await processRuns(engine, d1, NOW, { deps, clock })
    post.reviewStatus = 'changes_requested'
    await afterReviewChange(engine as never, d1, 'posts', 5, { action: 'request_changes', status: 'changes_requested', actorId: SAM, actorName: 'Sam', note: 'Shorter' }, NOW)
    const open = (await tasksOf(d1)).filter((t) => !t.done)
    expect(open).toMatchObject([{ title: 'Make changes to Hello', assigneeId: ADMIN, description: 'Sam asked for changes: Shorter' }])
    expect((await store.recentRuns(d1))[0].status).toBe('waiting')
    post.reviewStatus = 'none'
    await afterReviewChange(engine as never, d1, 'posts', 5, { action: 'withdraw', status: 'none', actorId: ADMIN, actorName: 'Ada' }, NOW)
    expect((await store.recentRuns(d1))[0].status).toBe('stopped')
  })
  it('an approval that arrives after someone stopped the run does not start it again', async () => {
    const { d1 } = await database()
    const id = (await store.saveAutomation(d1, askSam, null, ADMIN, NOW.toISOString()))!
    const runId = await store.startRun(d1, id, { vars: {} }, NOW.toISOString())
    const [run] = await store.readyRuns(d1, NOW.toISOString())
    await store.saveRun(d1, { ...run, status: 'waiting' }, NOW.toISOString(), { refKey: 'posts:5' })
    expect(await store.stopRun(d1, runId, NOW.toISOString())).toBe(true)
    expect(await store.saveRun(d1, { ...run, status: 'queued' }, NOW.toISOString(), { onlyWaiting: true })).toBe(false)
    expect((await store.recentRuns(d1))[0].status).toBe('stopped')
  })
  it('does not ask for approval of something created already live', async () => {
    const { d1 } = await database()
    await store.saveAutomation(d1, askSam, null, ADMIN, NOW.toISOString())
    expect(await dispatchAutomationEvent(d1, 'content.created', { id: 5, collection: 'posts', status: 'published' }, NOW)).toBe(0)
  })
  it('a writer may pick only someone the flow lets approve', async () => {
    const flow: Doc = { id: 1, name: 'F', collection: 'posts', active: true, submitterRoles: [], steps: [{ name: 'Check', approverRoles: [], approverUsers: [SAM], alsoRoles: false, approvalsNeeded: 1 }] }
    const { engine, post } = fakeEngine({ flows: [flow] })
    const submit = (assignTo: number) => handleReviewPost({ engine, viewer: viewer(EDITOR, 'Ed', false) as never, origin: 'https://acme.test', body: { collection: 'posts', id: 5, action: 'submit', assignTo } })
    expect(await submit(EDITOR)).toMatchObject({ status: 400 })
    expect(await submit(99)).toMatchObject({ status: 400 })
    expect(post.reviewStatus).toBe('none')
    expect(await submit(SAM)).toMatchObject({ status: 200 })
    expect(post.reviewStatus).toBe('in_review')
  })
  it('without a pick, everyone the flow names gets a task, and running it twice adds none', async () => {
    const { d1 } = await database()
    const flow: Doc = { id: 1, name: 'F', collection: 'posts', active: true, submitterRoles: [], steps: [{ name: 'Check', approverRoles: [], approverUsers: [ADMIN, SAM], alsoRoles: false, approvalsNeeded: 1 }] }
    const { engine, post } = fakeEngine({ flows: [flow] })
    Object.assign(post, { reviewStatus: 'in_review', reviewRequestedBy: EDITOR, reviewRequestedAt: NOW.toISOString(), reviewStep: 0 })
    await syncApprovalTasks(engine as never, d1, 'posts', 5, NOW.toISOString())
    await syncApprovalTasks(engine as never, d1, 'posts', 5, NOW.toISOString())
    expect((await tasksOf(d1)).map((t) => t.assigneeId)).toEqual([ADMIN, SAM])
  })
})

describe('conditions and the new steps', () => {
  const paid = (value: string): AutomationTrigger => ({ kind: 'event', event: 'order.paid', collection: '', conditions: [{ tag: 'amount', op: 'over', value }] })

  it('keeps conditions and the new steps through the checks', () => {
    const parsed = parseAutomation(input({ trigger: paid('50'), steps: [{ type: 'send_push', personId: ADMIN, title: 'Big order', body: '' }, { type: 'call_webhook', webhookId: 4 }] }))
    expect(parsed.ok && parsed.value.trigger).toEqual(paid('50'))
    expect(parsed.ok && automationSentence(parsed.value, [{ id: ADMIN, name: 'Ada' }])).toBe('When an order is paid, only if amount is more than "50": send Ada a notification, then call a webhook.')
    expect(parseAutomation(input({ steps: [{ type: 'add_tag', tag: 'news' }] })).ok).toBe(false)
  })

  it('starts only when the conditions hold', async () => {
    const { d1 } = await database()
    await store.saveAutomation(d1, input({ trigger: paid('50') }), null, ADMIN, '2026-01-01T00:00:00.000Z')
    expect(await dispatchAutomationEvent(d1, 'order.paid', { id: 1, amount: 20 })).toBe(0)
    expect(await dispatchAutomationEvent(d1, 'order.paid', { id: 2, amount: 80 })).toBe(1)
  })
})

describe('built-in checks', () => {
  it('gives the owner a task only when the check finds something', async () => {
    const { d1 } = await database()
    const step: AutomationStep = { type: 'site_check', check: 'backup' }
    const id = (await store.saveAutomation(d1, input({ steps: [step] }), null, ADMIN, NOW.toISOString()))!
    const { engine } = fakeEngine()
    await store.startRun(d1, id, { vars: {} }, NOW.toISOString())
    await processRuns(engine, d1, NOW, { clock, deps: fakeDeps({ check: async () => null }).deps })
    expect(await tasksOf(d1)).toHaveLength(0)
    await store.startRun(d1, id, { vars: {} }, NOW.toISOString())
    await processRuns(engine, d1, NOW, { clock, deps: fakeDeps({ check: async () => ({ title: 'No backup', details: 'Take one.', href: '' }) }).deps })
    expect(await tasksOf(d1)).toHaveLength(1)
  })
})
