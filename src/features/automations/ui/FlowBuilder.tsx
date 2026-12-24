'use client'

import React, { useRef } from 'react'

import { BLOG_LENGTH_WORDS, BLOG_TONES, type BlogLength, type BlogTone } from '@/features/blogBuilder/request'

import { AUTOMATION_EVENTS, CHECK_LABELS, automationSentence, blankStep, CONDITION_OPS, MAX_CONDITIONS, MAX_STEPS, STEP_LABELS, tagsFor, WEEKDAYS, type AutomationEvent, type AutomationInput, type AutomationStep, type AutomationTrigger, type Condition, type EmailStep, type EventTrigger, type Person, type ScheduleTrigger, type StepType } from '../model'
import { DraftButton } from '@/admin/fields/DraftWithAi'

type Props = {
  draft: AutomationInput
  people: Person[]
  webhooks: Person[]
  me: number
  timeZone: string
  busy: boolean
  onChange: (draft: AutomationInput) => void
  onCancel: () => void
  onSave: () => void
}

const STEP_TYPES = Object.keys(STEP_LABELS) as StepType[]
const COLLECTIONS = [['', 'Any content'], ['posts', 'Posts'], ['pages', 'Pages'], ['events', 'Events'], ['courses', 'Courses'], ['products', 'Products']] as const
const defaultSchedule: ScheduleTrigger = { kind: 'schedule', every: 'week', weekday: 1, day: 1, time: '09:00' }

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="au-field">
    <span>{label}</span>
    {children}
    {hint ? <small className="text-muted">{hint}</small> : null}
  </label>
)

const PersonPicker: React.FC<{ label: string; value: number | null; people: Person[]; anyone?: string; onChange: (id: number | null) => void }> = ({ label, value, people, anyone, onChange }) => (
  <Field label={label}>
    <select className="select" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{anyone ?? 'Choose a person'}</option>
      {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  </Field>
)

/** A text box with the merge tags that work at this step. A tag goes in where the cursor is. */
const TaggedText: React.FC<{ label: string; value: string; rows?: number; tags: { tag: string; label: string }[]; onChange: (value: string) => void }> = ({ label, value, rows, tags, onChange }) => {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const insert = (tag: string) => {
    const at = ref.current?.selectionStart ?? value.length
    const end = ref.current?.selectionEnd ?? at
    onChange(`${value.slice(0, at)}{{${tag}}}${value.slice(end)}`)
    ref.current?.focus()
  }
  return (
    <div className="au-tagged">
      <Field label={label}>
        {rows ? <textarea ref={ref} className="textarea" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} /> : <input ref={ref} className="input" value={value} onChange={(e) => onChange(e.target.value)} />}
      </Field>
      <div className="au-tags" role="group" aria-label={`Add to ${label.toLowerCase()}`}>
        {tags.map((t) => <button key={t.tag} type="button" className="au-tag" onClick={() => insert(t.tag)}>+ {t.label}</button>)}
      </div>
    </div>
  )
}

const Conditions: React.FC<{ trigger: EventTrigger; onChange: (trigger: AutomationTrigger) => void }> = ({ trigger, onChange }) => {
  const tags = tagsFor(trigger, [], 0).filter((t) => !['site_name', 'date', 'link', 'event'].includes(t.tag))
  const list = trigger.conditions ?? []
  const set = (conditions: Condition[]) => onChange({ ...trigger, conditions })
  const change = (index: number, next: Partial<Condition>) => set(list.map((c, i) => (i === index ? { ...c, ...next } : c)))
  if (tags.length === 0) return null
  return (
    <>
      {list.map((condition, index) => (
        <div key={index} className="au-row">
          <Field label="Only if">
            <select className="select" value={condition.tag} onChange={(e) => change(index, { tag: e.target.value })}>
              {tags.map((t) => <option key={t.tag} value={t.tag}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Check">
            <select className="select" value={condition.op} onChange={(e) => change(index, { op: e.target.value as Condition['op'] })}>
              {CONDITION_OPS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="Value"><input className="input" value={condition.value} onChange={(e) => change(index, { value: e.target.value })} /></Field>
          <button type="button" className="btn" aria-label={`Remove condition ${index + 1}`} onClick={() => set(list.filter((_, i) => i !== index))}>Remove</button>
        </div>
      ))}
      {list.length < MAX_CONDITIONS && <button type="button" className="btn au-add" onClick={() => set([...list, { tag: tags[0].tag, op: 'is', value: '' }])}>+ Add a condition</button>}
    </>
  )
}

const TriggerFields: React.FC<{ trigger: AutomationTrigger; timeZone: string; onChange: (trigger: AutomationTrigger) => void }> = ({ trigger, timeZone, onChange }) => (
  <>
    <div className="au-choice" role="radiogroup" aria-label="What starts it">
      {([['schedule', 'On a schedule'], ['event', 'When something happens'], ['manual', 'When I press Run now']] as const).map(([kind, label]) => (
        <label key={kind}>
          <input type="radio" name="au-trigger" checked={trigger.kind === kind} onChange={() => onChange(kind === 'schedule' ? defaultSchedule : kind === 'event' ? { kind: 'event', event: 'content.created', collection: 'posts' } : { kind: 'manual' })} />
          {label}
        </label>
      ))}
    </div>
    {trigger.kind === 'schedule' && (
      <div className="au-row">
        <Field label="Repeat">
          <select className="select" value={trigger.every} onChange={(e) => onChange({ ...trigger, every: e.target.value as ScheduleTrigger['every'] })}>
            <option value="day">Every day</option>
            <option value="week">Every week</option>
            <option value="month">Every month</option>
          </select>
        </Field>
        {trigger.every === 'week' && (
          <Field label="On">
            <select className="select" value={trigger.weekday} onChange={(e) => onChange({ ...trigger, weekday: Number(e.target.value) })}>
              {WEEKDAYS.map((day, i) => <option key={day} value={i}>{day}</option>)}
            </select>
          </Field>
        )}
        {trigger.every === 'month' && (
          <Field label="On day">
            <input className="input" type="number" min={1} max={31} value={trigger.day} onChange={(e) => onChange({ ...trigger, day: Number(e.target.value) })} />
          </Field>
        )}
        <Field label="At" hint={`Site time (${timeZone})`}>
          <input className="input" type="time" value={trigger.time} onChange={(e) => onChange({ ...trigger, time: e.target.value })} />
        </Field>
      </div>
    )}
    {trigger.kind === 'event' && (
      <div className="au-row">
        <Field label="When">
          <select className="select" value={trigger.event} onChange={(e) => onChange({ ...trigger, event: e.target.value as AutomationEvent, conditions: [] })}>
            {AUTOMATION_EVENTS.map((event) => <option key={event.key} value={event.key}>{event.label}</option>)}
          </select>
        </Field>
        {AUTOMATION_EVENTS.find((e) => e.key === trigger.event)?.doc && (
          <Field label="For">
            <select className="select" value={trigger.collection} onChange={(e) => onChange({ ...trigger, collection: e.target.value as typeof trigger.collection })}>
              {COLLECTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
        )}
      </div>
    )}
    {trigger.kind === 'event' && <Conditions trigger={trigger} onChange={onChange} />}
  </>
)

const emailNotes = (about: string, step: EmailStep, tags: { tag: string }[]): string =>
  `An automated email for the automation "${about}", sent to ${step.to === 'custom' ? 'a chosen address' : step.to}. Subject so far: ${step.subject}. Message so far: ${step.body}. Merge tags you may use: ${tags.map((t) => `{{${t.tag}}}`).join(' ')}`

const StepFields: React.FC<{ about: string; step: AutomationStep; people: Person[]; webhooks: Person[]; tags: { tag: string; label: string }[]; onChange: (step: AutomationStep) => void }> = ({ about, step, people, webhooks, tags, onChange }) => {
  switch (step.type) {
    case 'write_post':
      return (
        <>
          <Field label="Topics, one per line" hint="Each run takes the next topic, then starts again from the top with a new angle. The article is saved as a draft and uses your AI key.">
            <textarea className="textarea" rows={4} value={step.topics.join('\n')} onChange={(e) => onChange({ ...step, topics: e.target.value.split('\n') })} />
          </Field>
          <div className="au-row">
            <Field label="Tone">
              <select className="select" value={step.tone} onChange={(e) => onChange({ ...step, tone: e.target.value as BlogTone })}>
                {BLOG_TONES.map((tone) => <option key={tone} value={tone}>{tone.charAt(0).toUpperCase() + tone.slice(1)}</option>)}
              </select>
            </Field>
            <Field label="Length">
              <select className="select" value={step.length} onChange={(e) => onChange({ ...step, length: e.target.value as BlogLength })}>
                {Object.entries(BLOG_LENGTH_WORDS).map(([key, words]) => <option key={key} value={key}>About {words} words</option>)}
              </select>
            </Field>
          </div>
          <Field label="Who it is for (optional)"><input className="input" value={step.audience} onChange={(e) => onChange({ ...step, audience: e.target.value })} /></Field>
          <Field label="Keywords, separated by commas (optional)"><input className="input" value={step.keywords} onChange={(e) => onChange({ ...step, keywords: e.target.value })} /></Field>
          <Field label="Call to action at the end (optional)"><input className="input" value={step.callToAction} onChange={(e) => onChange({ ...step, callToAction: e.target.value })} /></Field>
        </>
      )
    case 'request_approval':
      return (
        <>
          <PersonPicker label="Who approves it" value={step.approverId} people={people} anyone="Anyone who can approve" onChange={(approverId) => onChange({ ...step, approverId })} />
          <Field label="Note for them (optional)"><input className="input" value={step.note} onChange={(e) => onChange({ ...step, note: e.target.value })} /></Field>
          <p className="text-muted">They get a task with Approve and Request changes. Approving puts it live, then the next step runs.</p>
        </>
      )
    case 'create_task':
      return (
        <>
          <TaggedText label="Task" value={step.title} tags={tags} onChange={(title) => onChange({ ...step, title })} />
          <div className="au-row">
            <PersonPicker label="Who does it" value={step.assigneeId} people={people} onChange={(assigneeId) => onChange({ ...step, assigneeId })} />
            <Field label="Due in days (optional)">
              <input className="input" type="number" min={0} max={365} value={step.dueDays ?? ''} onChange={(e) => onChange({ ...step, dueDays: e.target.value === '' ? null : Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Details (optional)"><textarea className="textarea" rows={2} value={step.description} onChange={(e) => onChange({ ...step, description: e.target.value })} /></Field>
        </>
      )
    case 'send_email':
      return (
        <>
          <div className="au-row">
            <Field label="Send to">
              <select className="select" value={step.to} onChange={(e) => onChange({ ...step, to: e.target.value as EmailStep['to'] })}>
                <option value="person">Someone on the team</option>
                <option value="requester">Whoever asked for approval</option>
                <option value="approver">Whoever approved it</option>
                <option value="customer">The customer who paid</option>
                <option value="member">The new member</option>
                <option value="custom">Another address</option>
              </select>
            </Field>
            {step.to === 'person' && <PersonPicker label="Person" value={step.personId} people={people} onChange={(personId) => onChange({ ...step, personId })} />}
            {step.to === 'custom' && <Field label="Email address"><input className="input" type="email" value={step.customTo} onChange={(e) => onChange({ ...step, customTo: e.target.value })} /></Field>}
          </div>
          <TaggedText label="Subject" value={step.subject} tags={tags} onChange={(subject) => onChange({ ...step, subject })} />
          {!step.subject && <DraftButton kind="emailSubject" context={() => emailNotes(about, step, tags)} onDraft={(subject) => onChange({ ...step, subject })} />}
          <TaggedText label="Message" rows={4} value={step.body} tags={tags} onChange={(body) => onChange({ ...step, body })} />
          {!step.body && <DraftButton kind="emailBody" context={() => emailNotes(about, step, tags)} onDraft={(body) => onChange({ ...step, body })} />}
        </>
      )
    case 'weekly_note':
      return <p className="text-muted">Built in. Sends each person their streak, the site score and one next step, by email or on their device, and puts that step on their task list. Each person can stop it in My preferences.</p>
    case 'send_push':
      return (
        <>
          <PersonPicker label="Who gets it" value={step.personId} people={people} onChange={(personId) => onChange({ ...step, personId })} />
          <TaggedText label="Title" value={step.title} tags={tags} onChange={(title) => onChange({ ...step, title })} />
          <TaggedText label="Message" rows={2} value={step.body} tags={tags} onChange={(body) => onChange({ ...step, body })} />
          <p className="text-muted">They need notifications switched on in their browser.</p>
        </>
      )
    case 'call_webhook':
      return (
        <>
          <Field label="Webhook" hint="Add webhooks under Settings, then pick one here. It must be switched on.">
            <select className="select" value={step.webhookId ?? ''} onChange={(e) => onChange({ ...step, webhookId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Choose a webhook</option>
              {webhooks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
        </>
      )
    case 'add_tag':
      return <Field label="Tag"><input className="input" value={step.tag} maxLength={60} onChange={(e) => onChange({ ...step, tag: e.target.value })} /></Field>
    case 'unpublish':
      return <p className="text-muted">Takes it off the live site and keeps it as a draft.</p>
    case 'site_check':
      return <p className="text-muted">Built in. It will {CHECK_LABELS[step.check]}, and gives you a task only when something needs you.</p>
    case 'weekly_goal':
      return <p className="text-muted">Built in. When this goal is one of someone&apos;s three for the week, it goes on their task list. Turn the automation off to stop offering the goal.</p>
    case 'publish':
      return <p className="text-muted">Puts it live without anyone checking it. To have a person check first, use &quot;{STEP_LABELS.request_approval}&quot; instead.</p>
  }
}

/** One automation as a flow from top to bottom: what starts it, then each step, with a button to add the next. */
export function FlowBuilder({ draft, people, webhooks, me, timeZone, busy, onChange, onCancel, onSave }: Props) {
  const setSteps = (steps: AutomationStep[]) => onChange({ ...draft, steps })
  const replace = (index: number, step: AutomationStep) => setSteps(draft.steps.map((s, i) => (i === index ? step : s)))
  const move = (index: number, by: number) => {
    const steps = [...draft.steps]
    const [step] = steps.splice(index, 1)
    steps.splice(index + by, 0, step)
    setSteps(steps)
  }
  const fresh = (type: StepType): AutomationStep => {
    const step = blankStep(type)
    if (step.type === 'request_approval') return { ...step, approverId: me }
    if (step.type === 'create_task') return { ...step, assigneeId: me }
    if (step.type === 'send_email') return { ...step, personId: me }
    if (step.type === 'send_push') return { ...step, personId: me }
    return step
  }

  return (
    <form className="au-builder" onSubmit={(e) => { e.preventDefault(); onSave() }}>
      <Field label="Name"><input className="input" value={draft.name} maxLength={120} required onChange={(e) => onChange({ ...draft, name: e.target.value })} /></Field>
      <ol className="au-flow">
        <li className="au-node au-node--trigger">
          <h3 className="au-node__title">What starts it</h3>
          <TriggerFields trigger={draft.trigger} timeZone={timeZone} onChange={(trigger) => onChange({ ...draft, trigger })} />
        </li>
        {draft.steps.map((step, index) => (
          <li key={index} className="au-node">
            <div className="au-node__head">
              <h3 className="au-node__title">Step {index + 1}</h3>
              <div className="au-node__tools">
                <button type="button" className="btn" disabled={index === 0} aria-label={`Move step ${index + 1} up`} onClick={() => move(index, -1)}>↑</button>
                <button type="button" className="btn" disabled={index === draft.steps.length - 1} aria-label={`Move step ${index + 1} down`} onClick={() => move(index, 1)}>↓</button>
                <button type="button" className="btn" disabled={draft.steps.length === 1} aria-label={`Remove step ${index + 1}`} onClick={() => setSteps(draft.steps.filter((_, i) => i !== index))}>Remove</button>
              </div>
            </div>
            <Field label="Do this">
              <select className="select" value={step.type} onChange={(e) => replace(index, fresh(e.target.value as StepType))}>
                {STEP_TYPES.filter((type) => (type !== 'weekly_goal' && type !== 'weekly_note' && type !== 'site_check') || step.type === type).map((type) => <option key={type} value={type}>{STEP_LABELS[type]}</option>)}
              </select>
            </Field>
            <StepFields about={draft.name} step={step} people={people} webhooks={webhooks} tags={tagsFor(draft.trigger, draft.steps, index)} onChange={(next) => replace(index, next)} />
          </li>
        ))}
      </ol>
      {draft.steps.length < MAX_STEPS && <button type="button" className="btn au-add" onClick={() => setSteps([...draft.steps, fresh(draft.steps.at(-1)?.type === 'write_post' ? 'request_approval' : 'send_email')])}>+ Add a step</button>}
      <p className="au-summary">{automationSentence(draft, people)}</p>
      <div className="au-bar">
        <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
