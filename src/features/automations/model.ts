/**
 * Automations (Settings > Automations): one trigger, then steps that run in order. Pure: types, checks, the next run
 * time, the merge tags and the one-sentence summary. No database or engine here, so the builder screen and the tests
 * use the same rules as the runner. The gate and the Worker entry must not import this file (keep them light).
 */

import { BLOG_LENGTH_WORDS, BLOG_TONES, type BlogLength, type BlogTone } from '@/features/blogBuilder/request'
import { APPROVAL_COLLECTIONS, type ApprovalCollection } from '@/features/approval/workflows'
import { daysInMonth, fromDayNumber, toDayNumber, wallTimeIn, weekdayOfDay, zonedToUtc } from '@/features/editScreens/timeZone'
import { MERGE_TAGS, type MergeTag } from '@/features/notifications/triggers'
import { isGoalKey, type GoalKey } from '@/features/rewards/goals'

export const MAX_STEPS = 10
export const MAX_TOPICS = 50
export const MAX_NAME = 120

/** Events that can start an automation. Content and review events carry a document the later steps can act on. */
export const AUTOMATION_EVENTS = [
  { key: 'content.created', label: 'A draft or page is created', doc: true },
  { key: 'content.published', label: 'Content is published', doc: true },
  { key: 'review.requested', label: 'Someone asks for approval', doc: true },
  { key: 'review.approved', label: 'Content is approved', doc: true },
  { key: 'review.changes_requested', label: 'A reviewer asks for changes', doc: true },
  { key: 'form.submitted', label: 'A form is submitted', doc: false },
  { key: 'order.paid', label: 'An order is paid', doc: false },
  { key: 'booking.made', label: 'A booking is made', doc: false },
  { key: 'user.registered', label: 'Someone signs up', doc: false },
] as const
export type AutomationEvent = (typeof AUTOMATION_EVENTS)[number]['key']
export const isAutomationEvent = (value: unknown): value is AutomationEvent => AUTOMATION_EVENTS.some((e) => e.key === value)

export type ScheduleTrigger = { kind: 'schedule'; every: 'day' | 'week' | 'month'; weekday: number; day: number; time: string }
export const CONDITION_OPS = [
  { key: 'is', label: 'is' },
  { key: 'not', label: 'is not' },
  { key: 'contains', label: 'contains' },
  { key: 'over', label: 'is more than' },
] as const
export type Condition = { tag: string; op: (typeof CONDITION_OPS)[number]['key']; value: string }
export const MAX_CONDITIONS = 5
export type EventTrigger = { kind: 'event'; event: AutomationEvent; collection: ApprovalCollection | ''; conditions?: Condition[] }
export type AutomationTrigger = ScheduleTrigger | EventTrigger | { kind: 'manual' }

export type WritePostStep = { type: 'write_post'; topics: string[]; audience: string; tone: BlogTone; length: BlogLength; keywords: string; callToAction: string }
export type ApprovalStep = { type: 'request_approval'; approverId: number | null; note: string }
export type TaskStep = { type: 'create_task'; title: string; description: string; assigneeId: number | null; dueDays: number | null }
export type EmailStep = { type: 'send_email'; to: 'person' | 'requester' | 'approver' | 'custom'; personId: number | null; customTo: string; subject: string; body: string }
export type PublishStep = { type: 'publish' }
export type PushStep = { type: 'send_push'; personId: number | null; title: string; body: string }
export type WebhookStep = { type: 'call_webhook'; webhookId: number | null }
export type TagStep = { type: 'add_tag'; tag: string }
export type UnpublishStep = { type: 'unpublish' }
/** Content that has a tags list. */
export const TAGGABLE: readonly string[] = ['posts', 'events']
/** The built-in step of a weekly goal automation (features/rewards/goalAutomations.ts). */
export type GoalStep = { type: 'weekly_goal'; goal: GoalKey }
/** The built-in step of the weekly note automation (features/rewards/noteAutomation.ts). */
export type NoteStep = { type: 'weekly_note' }
export type AutomationStep = WritePostStep | ApprovalStep | TaskStep | EmailStep | PublishStep | PushStep | WebhookStep | TagStep | UnpublishStep | GoalStep | NoteStep
export type StepType = AutomationStep['type']

export type AutomationInput = { id?: number; name: string; enabled: boolean; trigger: AutomationTrigger; steps: AutomationStep[] }

export type Person = { id: number; name: string }

/** Steps that ship with Engage. Running or switching them on is not work anyone did. */
export const isBuiltInStep = (step: AutomationStep): boolean => step.type === 'weekly_goal' || step.type === 'weekly_note'

export const STEP_LABELS: Record<StepType, string> = {
  write_post: 'Write a blog article with AI',
  request_approval: 'Ask someone to approve',
  create_task: 'Create a task',
  send_email: 'Send an email',
  publish: 'Publish it',
  unpublish: 'Change it back to draft',
  add_tag: 'Add a tag to it',
  send_push: 'Send a push notification',
  call_webhook: 'Call a webhook',
  weekly_goal: 'Add a weekly goal to tasks',
  weekly_note: 'Send "Your site this week"',
}

export const blankStep = (type: StepType): AutomationStep => {
  switch (type) {
    case 'write_post':
      return { type, topics: [], audience: '', tone: 'friendly', length: 'medium', keywords: '', callToAction: '' }
    case 'request_approval':
      return { type, approverId: null, note: '' }
    case 'create_task':
      return { type, title: '', description: '', assigneeId: null, dueDays: null }
    case 'send_email':
      return { type, to: 'person', personId: null, customTo: '', subject: '', body: '' }
    case 'publish':
    case 'unpublish':
      return { type }
    case 'add_tag':
      return { type, tag: '' }
    case 'send_push':
      return { type, personId: null, title: '', body: '' }
    case 'call_webhook':
      return { type, webhookId: null }
    case 'weekly_goal':
      return { type, goal: 'post' }
    case 'weekly_note':
      return { type }
  }
}

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const line = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const block = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const id = (value: unknown): number | null => (Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : null)
const whole = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}
const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {})

type Result<T> = { ok: true; value: T } | { ok: false; error: string }
const no = (error: string): { ok: false; error: string } => ({ ok: false, error })

export function parseTrigger(input: unknown): Result<AutomationTrigger> {
  const t = record(input)
  if (t.kind === 'manual') return { ok: true, value: { kind: 'manual' } }
  if (t.kind === 'schedule') {
    if (t.every !== 'day' && t.every !== 'week' && t.every !== 'month') return no('Choose how often it runs.')
    if (typeof t.time !== 'string' || !TIME.test(t.time)) return no('Choose a time.')
    return { ok: true, value: { kind: 'schedule', every: t.every, weekday: whole(t.weekday, 0, 6, 1), day: whole(t.day, 1, 31, 1), time: t.time } }
  }
  if (t.kind === 'event') {
    if (!isAutomationEvent(t.event)) return no('Choose what starts it.')
    const collection = (APPROVAL_COLLECTIONS as readonly unknown[]).includes(t.collection) ? (t.collection as ApprovalCollection) : ''
    const conditions = (Array.isArray(t.conditions) ? t.conditions : []).slice(0, MAX_CONDITIONS).map((entry) => {
      const c = record(entry)
      return { tag: line(c.tag, 60), op: CONDITION_OPS.find((o) => o.key === c.op)?.key ?? 'is', value: line(c.value, 200) }
    })
    if (conditions.some((c) => !c.tag || !c.value)) return no('Fill in each condition, or remove it.')
    return { ok: true, value: { kind: 'event', event: t.event, collection: triggerHasDoc(t.event) ? collection : '', ...(conditions.length ? { conditions } : {}) } }
  }
  return no('Choose what starts it.')
}

const triggerHasDoc = (event: AutomationEvent): boolean => AUTOMATION_EVENTS.some((e) => e.key === event && e.doc)

function parseStep(input: unknown): Result<AutomationStep> {
  const s = record(input)
  switch (s.type) {
    case 'write_post': {
      const list = Array.isArray(s.topics) ? s.topics : []
      const topics = [...new Set(list.map((t) => line(t, 300)).filter(Boolean))].slice(0, MAX_TOPICS)
      if (topics.length === 0) return no('add at least one topic.')
      return {
        ok: true,
        value: {
          type: 'write_post',
          topics,
          audience: line(s.audience, 200),
          tone: (BLOG_TONES as readonly unknown[]).includes(s.tone) ? (s.tone as BlogTone) : 'friendly',
          length: typeof s.length === 'string' && Object.keys(BLOG_LENGTH_WORDS).includes(s.length) ? (s.length as BlogLength) : 'medium',
          keywords: line(s.keywords, 300),
          callToAction: line(s.callToAction, 200),
        },
      }
    }
    case 'request_approval':
      return { ok: true, value: { type: 'request_approval', approverId: id(s.approverId), note: block(s.note, 1000) } }
    case 'create_task': {
      const title = line(s.title, 200)
      const assigneeId = id(s.assigneeId)
      if (!title) return no('give the task a title.')
      if (!assigneeId) return no('choose who gets the task.')
      return { ok: true, value: { type: 'create_task', title, description: block(s.description, 2000), assigneeId, dueDays: s.dueDays === null || s.dueDays === undefined || s.dueDays === '' ? null : whole(s.dueDays, 0, 365, 0) } }
    }
    case 'send_email': {
      const to = s.to === 'requester' || s.to === 'approver' || s.to === 'custom' ? s.to : 'person'
      const personId = id(s.personId)
      const customTo = line(s.customTo, 200)
      if (to === 'person' && !personId) return no('choose who gets the email.')
      if (to === 'custom' && !EMAIL.test(customTo)) return no('enter a valid email address.')
      const subject = line(s.subject, 200)
      const body = block(s.body, 5000)
      if (!subject) return no('add a subject.')
      if (!body) return no('add the message.')
      return { ok: true, value: { type: 'send_email', to, personId: to === 'person' ? personId : null, customTo: to === 'custom' ? customTo : '', subject, body } }
    }
    case 'publish':
      return { ok: true, value: { type: 'publish' } }
    case 'unpublish':
      return { ok: true, value: { type: 'unpublish' } }
    case 'add_tag': {
      const tag = line(s.tag, 60)
      if (!tag) return no('enter the tag.')
      return { ok: true, value: { type: 'add_tag', tag } }
    }
    case 'send_push': {
      const personId = id(s.personId)
      const title = line(s.title, 120)
      if (!personId) return no('choose who gets the notification.')
      if (!title) return no('give the notification a title.')
      return { ok: true, value: { type: 'send_push', personId, title, body: block(s.body, 400) } }
    }
    case 'call_webhook': {
      const webhookId = id(s.webhookId)
      if (!webhookId) return no('choose a webhook.')
      return { ok: true, value: { type: 'call_webhook', webhookId } }
    }
    case 'weekly_goal':
      if (!isGoalKey(s.goal)) return no('that goal does not exist.')
      return { ok: true, value: { type: 'weekly_goal', goal: s.goal } }
    case 'weekly_note':
      return { ok: true, value: { type: 'weekly_note' } }
    default:
      return no('choose what this step does.')
  }
}

/** Checks a whole automation. The messages are shown next to the form. */
export function parseAutomation(input: unknown): Result<AutomationInput> {
  const a = record(input)
  const name = line(a.name, MAX_NAME)
  if (!name) return no('Give the automation a name.')
  const trigger = parseTrigger(a.trigger)
  if (trigger.ok === false) return trigger
  const raw = Array.isArray(a.steps) ? a.steps : []
  if (raw.length === 0) return no('Add at least one step.')
  if (raw.length > MAX_STEPS) return no(`Use up to ${MAX_STEPS} steps.`)
  const steps: AutomationStep[] = []
  let hasDoc = trigger.value.kind === 'event' && triggerHasDoc(trigger.value.event)
  let askedApproval = false
  for (const [index, entry] of raw.entries()) {
    const step = parseStep(entry)
    if (step.ok === false) return no(`Step ${index + 1}: ${step.error}`)
    const type = step.value.type
    // Writing posts on an event could feed itself (a published post starts the next one), so it needs a timer or a person.
    if (type === 'write_post' && trigger.value.kind === 'event') return no(`Step ${index + 1}: writing an article works on a schedule or when you run it yourself, not after an event.`)
    if (type === 'write_post' && steps.some((s) => s.type === 'write_post')) return no(`Step ${index + 1}: one automation writes one article. Make a second automation for another.`)
    if (type === 'write_post') hasDoc = true
    const collection = trigger.value.kind === 'event' ? trigger.value.collection : ''
    if (type === 'add_tag' && collection && !TAGGABLE.includes(collection)) return no(`Step ${index + 1}: only posts and events have tags.`)
    if ((type === 'request_approval' || type === 'publish' || type === 'add_tag' || type === 'unpublish') && !hasDoc) return no(`Step ${index + 1}: there is no content to ${type === 'request_approval' ? 'approve' : type === 'publish' ? 'publish' : 'change'} yet. Add "${STEP_LABELS.write_post}" first, or start from a content event.`)
    if (type === 'request_approval') {
      if (askedApproval) return no(`Step ${index + 1}: ask for approval once. For several approvers in a row, add steps to the approval flow.`)
      if (trigger.value.kind === 'event' && trigger.value.event !== 'content.created') return no(`Step ${index + 1}: only a new draft can be sent for approval.`)
      askedApproval = true
    }
    steps.push(step.value)
  }
  const automationId = id(a.id)
  return { ok: true, value: { ...(automationId ? { id: automationId } : {}), name, enabled: a.enabled !== false, trigger: trigger.value, steps } }
}

/** True when every condition holds for the event's values. Text is compared without case. */
export function conditionsMet(conditions: readonly Condition[] | undefined, vars: Record<string, string>): boolean {
  return (conditions ?? []).every((c) => {
    const have = (vars[c.tag] ?? '').trim().toLowerCase()
    const want = c.value.toLowerCase()
    if (c.op === 'is') return have === want
    if (c.op === 'not') return have !== want
    if (c.op === 'contains') return have.includes(want)
    return have !== '' && Number(have) > Number(want)
  })
}

/** The next time a schedule is due after `after`, in the site's time zone. A day the month does not have runs on its last day. */
export function nextRunAt(trigger: AutomationTrigger, after: Date, timeZone: string): Date | null {
  if (trigger.kind !== 'schedule') return null
  const [hour, minute] = trigger.time.split(':').map(Number)
  const start = toDayNumber(wallTimeIn(after, timeZone))
  for (let offset = 0; offset <= 62; offset += 1) {
    const ymd = fromDayNumber(start + offset)
    if (trigger.every === 'week' && weekdayOfDay(start + offset) !== trigger.weekday) continue
    if (trigger.every === 'month' && ymd.day !== Math.min(trigger.day, daysInMonth(ymd.year, ymd.month))) continue
    const at = zonedToUtc({ ...ymd, hour, minute }, timeZone)
    if (at.getTime() > after.getTime()) return at
  }
  return null
}

const DOC_TAGS: MergeTag[] = [
  { tag: 'title', label: 'Title of the article or page' },
  { tag: 'link', label: 'Link to open it in the admin' },
  { tag: 'requester', label: 'Who asked for approval' },
  { tag: 'approver', label: 'Who approved it' },
  { tag: 'note', label: 'The note left with the request or the answer' },
]
const BASE_TAGS: MergeTag[] = [
  { tag: 'site_name', label: 'Site name' },
  { tag: 'date', label: "Today's date" },
]

/** The merge tags a trigger and the steps before `index` fill in, for the tag picker. */
export function tagsFor(trigger: AutomationTrigger, steps: readonly AutomationStep[], index: number): MergeTag[] {
  const doc = (trigger.kind === 'event' && triggerHasDoc(trigger.event)) || steps.slice(0, index).some((s) => s.type === 'write_post')
  const event = trigger.kind === 'event' && !triggerHasDoc(trigger.event) ? MERGE_TAGS[trigger.event as keyof typeof MERGE_TAGS] ?? [] : []
  const seen = new Set<string>()
  return [...BASE_TAGS, ...(doc ? DOC_TAGS : []), ...event].filter((t) => !seen.has(t.tag) && Boolean(seen.add(t.tag)))
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function triggerSentence(trigger: AutomationTrigger): string {
  if (trigger.kind === 'manual') return 'When you press Run now'
  if (trigger.kind === 'schedule') {
    if (trigger.every === 'day') return `Every day at ${trigger.time}`
    if (trigger.every === 'week') return `Every ${WEEKDAYS[trigger.weekday]} at ${trigger.time}`
    return `Every month on day ${trigger.day} at ${trigger.time}`
  }
  const event = AUTOMATION_EVENTS.find((e) => e.key === trigger.event)
  const only = (trigger.conditions ?? []).map((c) => `${c.tag.replace(/_/g, ' ')} ${CONDITION_OPS.find((o) => o.key === c.op)?.label} "${c.value}"`).join(' and ')
  return `When ${event ? event.label.charAt(0).toLowerCase() + event.label.slice(1) : trigger.event}${trigger.collection ? ` (${trigger.collection})` : ''}${only ? `, only if ${only}` : ''}`
}

export function stepSentence(step: AutomationStep, people: readonly Person[]): string {
  const who = (personId: number | null): string => people.find((p) => p.id === personId)?.name ?? 'someone who has left'
  switch (step.type) {
    case 'write_post':
      return 'write a blog article'
    case 'request_approval':
      return `ask ${step.approverId ? who(step.approverId) : 'the usual approvers'} to approve it, then put it live`
    case 'create_task':
      return `give ${who(step.assigneeId)} the task "${step.title}"`
    case 'send_email':
      return `email ${step.to === 'custom' ? step.customTo : step.to === 'person' ? who(step.personId) : `the ${step.to}`}`
    case 'publish':
      return 'publish it'
    case 'unpublish':
      return 'change it back to draft'
    case 'add_tag':
      return `tag it "${step.tag}"`
    case 'send_push':
      return `send ${who(step.personId)} a notification`
    case 'call_webhook':
      return 'call a webhook'
    case 'weekly_goal':
      return "put this week's goal on the task list of the people who have it"
    case 'weekly_note':
      return 'send each person their weekly note and put their next step on their task list'
  }
}

/** "Every Monday at 09:00: write a blog article, then ask Sam to approve it, then put it live." */
export const automationSentence = (automation: Pick<AutomationInput, 'trigger' | 'steps'>, people: readonly Person[]): string =>
  `${triggerSentence(automation.trigger)}: ${automation.steps.map((s) => stepSentence(s, people)).join(', then ')}.`

export type Recipe = { key: string; title: string; text: string; build: (me: number) => AutomationInput }

const weekly: ScheduleTrigger = { kind: 'schedule', every: 'week', weekday: 1, day: 1, time: '09:00' }

/** Ready-made starting points. Each opens in the builder filled in, and nothing runs until it is saved. */
export const RECIPES: Recipe[] = [
  {
    key: 'weekly-article',
    title: 'Weekly blog article, checked by a person',
    text: 'AI writes a draft every Monday. The approver gets a task, and approving it puts the article live.',
    build: (me) => ({ name: 'Weekly blog article', enabled: true, trigger: weekly, steps: [blankStep('write_post'), { type: 'request_approval', approverId: me, note: 'New article ready to check.' }] }),
  },
  {
    key: 'recurring-task',
    title: 'Recurring task',
    text: 'Puts the same task on someone’s list every day, week or month.',
    build: (me) => ({ name: 'Monthly site check', enabled: true, trigger: { ...weekly, every: 'month' }, steps: [{ type: 'create_task', title: 'Check the site: forms, prices and contact details', description: '', assigneeId: me, dueDays: 3 }] }),
  },
  {
    key: 'new-draft-approval',
    title: 'Send every new post for approval',
    text: 'As soon as a post is created as a draft, the approver gets a task to check it.',
    build: (me) => ({ name: 'New posts need a check', enabled: true, trigger: { kind: 'event', event: 'content.created', collection: 'posts' }, steps: [{ type: 'request_approval', approverId: me, note: '' }] }),
  },
  {
    key: 'form-follow-up',
    title: 'Follow up every form',
    text: 'Creates a task to reply whenever a form is submitted.',
    build: (me) => ({ name: 'Follow up form entries', enabled: true, trigger: { kind: 'event', event: 'form.submitted', collection: '' }, steps: [{ type: 'create_task', title: 'Reply to {{form_title}} entry {{submission_id}}', description: '', assigneeId: me, dueDays: 1 }] }),
  },
]
