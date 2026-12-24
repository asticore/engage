'use client'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import React, { useCallback, useMemo, useState } from 'react'
import { CollapsibleCard } from '@/admin/components/CollapsibleCard'
import { APPROVAL_COLLECTIONS, MAX_APPROVALS_PER_STEP, isApprovalCollection, type ApprovalCollection } from '@/features/approval/workflows'
import {
  COLLECTION_LABELS,
  canAddStep,
  draftFromRecord,
  emptyDraft,
  emptyStep,
  errorMessageFrom,
  moveStep,
  payloadFromDraft,
  roleChoices,
  setAuthorRoute,
  setSectionRoute,
  setStandIn,
  toggleRole,
  toggleUser,
  unwrapDoc,
  validateDraft,
  type RoleChoice,
  type WorkflowDraft,
  type WorkflowRecord,
} from '@/features/approval/workflowForm'
import { flowSentence } from '@/features/approval/flowSummary'
import { EmptyState } from '@/admin/ui/EmptyState'
import './roles-workflows.css'

type RoleRow = { id: number; name: string; slug: string; builtIn?: boolean; permissions?: Record<string, Record<string, boolean | string | undefined>> | null }

export type Person = { id: number; name: string }

export type SectionOptions = Partial<Record<'pages' | 'posts', Array<{ key: string; label: string }>>>

type Props = {
  workflows: WorkflowRecord[]
  roles: RoleRow[]
  /** Staff users who can be named as approvers. */
  people?: Person[]
  /** Sections that can be given their own approvers: top-level pages and post categories. */
  sections?: SectionOptions
  canEdit: boolean
  /** The master switch in the Content approval rules. Workflows do nothing while it is off. */
  approvalEnabled: boolean
}

const ENDPOINT = '/api/approval-workflows'

/** A group of checkboxes: pick any number of roles. */
function RolePicker({ legend, hint, value, choices, onChange, disabled }: { legend: string; hint?: string; value: string[]; choices: RoleChoice[]; onChange: (next: string[]) => void; disabled: boolean }) {
  // A role that was deleted after being chosen stays visible so it can be removed.
  const known = new Set(choices.map((choice) => choice.slug))
  const missing = value.filter((slug) => !known.has(slug))
  return (
    <fieldset className="rw-roles" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="rw-role-list">
        {choices.map((choice) => (
          <label key={choice.slug} className={`rw-role${value.includes(choice.slug) ? ' rw-role--on' : ''}`}>
            <input type="checkbox" checked={value.includes(choice.slug)} onChange={() => onChange(toggleRole(value, choice.slug))} />
            <span>{choice.name}</span>
          </label>
        ))}
        {missing.map((slug) => (
          <label key={slug} className="rw-role rw-role--on rw-role--missing">
            <input type="checkbox" checked onChange={() => onChange(toggleRole(value, slug))} />
            <span>{slug} (role no longer exists)</span>
          </label>
        ))}
      </div>
      {hint && <p className="rw-hint">{hint}</p>}
    </fieldset>
  )
}

/** The form for one workflow: used for a new draft and inside each saved workflow's card. */
function WorkflowForm({
  draft,
  choices,
  people,
  sections,
  knownRoles,
  others,
  canEdit,
  busy,
  error,
  saveLabel,
  onChange,
  onSave,
  onCancel,
  onDelete,
  confirmDelete,
}: {
  draft: WorkflowDraft
  choices: RoleChoice[]
  people: Person[]
  sections: SectionOptions
  knownRoles: string[]
  others: Array<{ id: number; collection: string; active: boolean }>
  canEdit: boolean
  busy: boolean
  error: string | null
  saveLabel: string
  onChange: (next: WorkflowDraft) => void
  onSave: () => void
  onCancel?: () => void
  onDelete?: () => void
  confirmDelete?: boolean
}) {
  const t = useAdminT()
  const idBase = `rw-${draft.id ?? 'new'}`
  const problems = useMemo(() => validateDraft(draft, knownRoles, others), [draft, knownRoles, others])
  const [showProblems, setShowProblems] = useState(false)
  const disabled = !canEdit || busy
  const [routeAuthor, setRouteAuthor] = useState(0)
  const [routeApprover, setRouteApprover] = useState(0)
  const [sectionKey, setSectionKey] = useState('')
  const [sectionApprover, setSectionApprover] = useState(0)
  const sectionOptions = draft.collection === 'pages' || draft.collection === 'posts' ? (sections[draft.collection] ?? []) : []
  const sectionLabel = (key: string) => sectionOptions.find((option) => option.key === key)?.label ?? key
  const [awayUser, setAwayUser] = useState(0)
  const [coverUser, setCoverUser] = useState(0)
  const [awayUntil, setAwayUntil] = useState('')
  const personName = (id: number) => people.find((p) => p.id === id)?.name ?? `User ${id}`
  const roleName = (slug: string) => choices.find((choice) => choice.slug === slug)

  const setStep = (index: number, patch: Partial<WorkflowDraft['steps'][number]>) =>
    onChange({ ...draft, steps: draft.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)) })

  const weak = (slugs: string[]) => slugs.map(roleName).filter((choice): choice is RoleChoice => Boolean(choice) && !choice!.canApprove)

  return (
    <form
      className="rw-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (problems.length > 0) {
          setShowProblems(true)
          return
        }
        onSave()
      }}
    >
      <div className="rw-grid">
        <label className="rw-field" htmlFor={`${idBase}-name`}>
          <span>Name</span>
          <input id={`${idBase}-name`} className="eg-roles-input" type="text" maxLength={120} value={draft.name} disabled={disabled} onChange={(event) => onChange({ ...draft, name: event.target.value })} placeholder="Editorial then legal" />
        </label>
        <label className="rw-field" htmlFor={`${idBase}-collection`}>
          <span>Content type</span>
          <select id={`${idBase}-collection`} className="eg-roles-input" value={draft.collection} disabled={disabled} onChange={(event) => onChange({ ...draft, collection: event.target.value as ApprovalCollection })}>
            {APPROVAL_COLLECTIONS.map((value) => (
              <option key={value} value={value}>
                {COLLECTION_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="rw-check">
        <input type="checkbox" checked={draft.active} disabled={disabled} onChange={(event) => onChange({ ...draft, active: event.target.checked })} />
        <span>
          Active. Replaces the approvals count in the Content approval rules for {COLLECTION_LABELS[draft.collection].toLowerCase()}. Only one workflow can be active per content type.
        </span>
      </label>

      <label className="rw-check">
        <input type="checkbox" checked={draft.allowRepeatApprover} disabled={disabled} onChange={(event) => onChange({ ...draft, allowRepeatApprover: event.target.checked })} />
        <span>Let one person approve more than one step of the same review. Off keeps each step to a different person.</span>
      </label>

      <label className="rw-check">
        <span>Days a review may wait before it is overdue (0 for no limit). The approvers get one reminder email when it passes.</span>
        <input type="number" min={0} max={365} value={draft.reviewDueDays ?? 0} disabled={disabled} onChange={(event) => onChange({ ...draft, reviewDueDays: Math.max(0, Number(event.target.value) || 0) })} />
      </label>

      <RolePicker
        legend="Who can submit"
        hint="Leave all unticked to let anyone who can edit this content submit it. Admins can always submit."
        value={draft.submitterRoles}
        choices={choices}
        disabled={disabled}
        onChange={(next) => onChange({ ...draft, submitterRoles: next })}
      />

      {people.length > 1 && (
        <fieldset className="rw-roles" disabled={disabled}>
          <legend>A different approver for an author</legend>
          <p className="rw-hint">Work submitted by the author is approved by the person named, at every step, instead of the step&apos;s usual approvers.</p>
          {Object.entries(draft.authorRoutes).map(([author, approvers]) => (
            <p key={author} className="rw-hint">
              {people.find((p) => p.id === Number(author))?.name ?? `User ${author}`} is approved by {approvers.map((id) => people.find((p) => p.id === id)?.name ?? `User ${id}`).join(', ')}{' '}
              <button type="button" className="eg-roles-btnSecondary" onClick={() => onChange({ ...draft, authorRoutes: setAuthorRoute(draft.authorRoutes, Number(author), []) })}>Remove</button>
            </p>
          ))}
          <div className="rw-grid">
            <label className="rw-field" htmlFor={`${idBase}-route-author`}>
              <span>Author</span>
              <select id={`${idBase}-route-author`} className="eg-roles-input" value={routeAuthor} onChange={(event) => setRouteAuthor(Number(event.target.value))}>
                <option value={0}>Pick…</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="rw-field" htmlFor={`${idBase}-route-approver`}>
              <span>Approved by</span>
              <select id={`${idBase}-route-approver`} className="eg-roles-input" value={routeApprover} onChange={(event) => setRouteApprover(Number(event.target.value))}>
                <option value={0}>Pick…</option>
                {people.filter((p) => p.id !== routeAuthor).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="eg-roles-btnSecondary" disabled={!routeAuthor || !routeApprover} onClick={() => { onChange({ ...draft, authorRoutes: setAuthorRoute(draft.authorRoutes, routeAuthor, [...new Set([...(draft.authorRoutes[String(routeAuthor)] ?? []), routeApprover])]) }); setRouteApprover(0) }}>
            Add
          </button>
        </fieldset>
      )}

      {people.length > 0 && sectionOptions.length > 0 && (
        <fieldset className="rw-roles" disabled={disabled}>
          <legend>{t('approval.workflow.section.legend')}</legend>
          <p className="rw-hint">
            {draft.collection === 'pages' ? t('approval.workflow.section.hintPages') : t('approval.workflow.section.hintPosts')} {t('approval.workflow.section.hintRule')}
          </p>
          {Object.entries(draft.sectionRoutes).map(([key, approvers]) => (
            <p key={key} className="rw-hint">
              {t('approval.workflow.section.row', { section: sectionLabel(key), people: approvers.map(personName).join(', ') })}{' '}
              <button type="button" className="eg-roles-btnSecondary" onClick={() => onChange({ ...draft, sectionRoutes: setSectionRoute(draft.sectionRoutes, key, []) })}>{t('approval.workflow.remove')}</button>
            </p>
          ))}
          <div className="rw-grid">
            <label className="rw-field" htmlFor={`${idBase}-section`}>
              <span>{t('approval.workflow.section.field')}</span>
              <select id={`${idBase}-section`} className="eg-roles-input" value={sectionKey} onChange={(event) => setSectionKey(event.target.value)}>
                <option value="">{t('approval.workflow.pick')}</option>
                {sectionOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
              </select>
            </label>
            <label className="rw-field" htmlFor={`${idBase}-section-approver`}>
              <span>{t('approval.workflow.approvedBy')}</span>
              <select id={`${idBase}-section-approver`} className="eg-roles-input" value={sectionApprover} onChange={(event) => setSectionApprover(Number(event.target.value))}>
                <option value={0}>{t('approval.workflow.pick')}</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="eg-roles-btnSecondary" disabled={!sectionKey || !sectionApprover} onClick={() => { const key = sectionKey.trim().toLowerCase(); onChange({ ...draft, sectionRoutes: setSectionRoute(draft.sectionRoutes, key, [...new Set([...(draft.sectionRoutes[key] ?? []), sectionApprover])]) }); setSectionApprover(0) }}>
            {t('approval.workflow.add')}
          </button>
        </fieldset>
      )}

      {people.length > 1 && (
        <fieldset className="rw-roles" disabled={disabled}>
          <legend>{t('approval.workflow.standIn.legend')}</legend>
          <p className="rw-hint">{t('approval.workflow.standIn.hint')}</p>
          {draft.standIns.map((entry) => (
            <p key={entry.userId} className="rw-hint">
              {entry.until ? t('approval.workflow.standIn.row', { name: personName(entry.userId), cover: personName(entry.standInId), date: entry.until }) : t('approval.workflow.standIn.rowOpen', { name: personName(entry.userId), cover: personName(entry.standInId) })}{' '}
              <button type="button" className="eg-roles-btnSecondary" onClick={() => onChange({ ...draft, standIns: setStandIn(draft.standIns, entry.userId, null, null) })}>{t('approval.workflow.remove')}</button>
            </p>
          ))}
          <div className="rw-grid">
            <label className="rw-field" htmlFor={`${idBase}-away-user`}>
              <span>{t('approval.workflow.standIn.away')}</span>
              <select id={`${idBase}-away-user`} className="eg-roles-input" value={awayUser} onChange={(event) => setAwayUser(Number(event.target.value))}>
                <option value={0}>{t('approval.workflow.pick')}</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="rw-field" htmlFor={`${idBase}-cover-user`}>
              <span>{t('approval.workflow.standIn.coveredBy')}</span>
              <select id={`${idBase}-cover-user`} className="eg-roles-input" value={coverUser} onChange={(event) => setCoverUser(Number(event.target.value))}>
                <option value={0}>{t('approval.workflow.pick')}</option>
                {people.filter((p) => p.id !== awayUser).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="rw-field" htmlFor={`${idBase}-away-until`}>
              <span>{t('approval.workflow.standIn.until')}</span>
              <input id={`${idBase}-away-until`} className="eg-roles-input" type="date" value={awayUntil} onChange={(event) => setAwayUntil(event.target.value)} />
            </label>
          </div>
          <button type="button" className="eg-roles-btnSecondary" disabled={!awayUser || !coverUser} onClick={() => { onChange({ ...draft, standIns: setStandIn(draft.standIns, awayUser, coverUser, awayUntil || null) }); setAwayUser(0); setCoverUser(0); setAwayUntil('') }}>
            {t('approval.workflow.standIn.add')}
          </button>
        </fieldset>
      )}

      <h3 className="rw-steps-title">Steps</h3>
      <p className="rw-hint">Content goes through the steps in order. Admins can approve any step.</p>
      <ol className="rw-steps">
        {draft.steps.map((step, index) => {
          const weakRoles = weak(step.approverRoles)
          return (
            <li key={step.key} className="rw-step">
              <div className="rw-step-head">
                <strong>Step {index + 1}</strong>
                <span className="rw-step-actions">
                  <button type="button" className="eg-roles-btnSecondary" disabled={disabled || index === 0} aria-label={t('aria.stepMoveUp', { n: index + 1 })} onClick={() => onChange({ ...draft, steps: moveStep(draft.steps, index, index - 1) })}>
                    Up
                  </button>
                  <button type="button" className="eg-roles-btnSecondary" disabled={disabled || index === draft.steps.length - 1} aria-label={t('aria.stepMoveDown', { n: index + 1 })} onClick={() => onChange({ ...draft, steps: moveStep(draft.steps, index, index + 1) })}>
                    Down
                  </button>
                  <button type="button" className="eg-roles-btnSecondary" disabled={disabled || draft.steps.length <= 1} aria-label={t('aria.stepRemove', { n: index + 1 })} onClick={() => onChange({ ...draft, steps: draft.steps.filter((_, i) => i !== index) })}>
                    Remove
                  </button>
                </span>
              </div>
              <div className="rw-grid">
                <label className="rw-field" htmlFor={`${idBase}-step-${step.key}-name`}>
                  <span>Step name</span>
                  <input id={`${idBase}-step-${step.key}-name`} className="eg-roles-input" type="text" maxLength={120} value={step.name} disabled={disabled} onChange={(event) => setStep(index, { name: event.target.value })} placeholder="Legal review" />
                </label>
                <label className="rw-field" htmlFor={`${idBase}-step-${step.key}-count`}>
                  <span>Approvals needed</span>
                  <input
                    id={`${idBase}-step-${step.key}-count`}
                    className="eg-roles-input"
                    type="number"
                    min={1}
                    max={MAX_APPROVALS_PER_STEP}
                    step={1}
                    value={step.approvalsNeeded}
                    disabled={disabled}
                    onChange={(event) => setStep(index, { approvalsNeeded: event.target.value === '' ? 0 : Number(event.target.value) })}
                  />
                </label>
              </div>
              <RolePicker legend="Who can approve this step" value={step.approverRoles} choices={choices} disabled={disabled} onChange={(next) => setStep(index, { approverRoles: next })} />
              {people.length > 0 && (
                <fieldset className="rw-roles" disabled={disabled}>
                  <legend>Or name the people who approve this step</legend>
                  <div className="rw-role-list">
                    {people.map((person) => (
                      <label key={person.id} className={`rw-role${step.approverUsers.includes(person.id) ? ' rw-role--on' : ''}`}>
                        <input type="checkbox" checked={step.approverUsers.includes(person.id)} onChange={() => setStep(index, { approverUsers: toggleUser(step.approverUsers, person.id) })} />
                        <span>{person.name}</span>
                      </label>
                    ))}
                  </div>
                  <p className="rw-hint">When anyone is named here, only they (and admins) can approve this step.</p>
                  {step.approverUsers.length > 0 && (
                    <label className="rw-check">
                      <input type="checkbox" checked={step.alsoRoles} onChange={(event) => setStep(index, { alsoRoles: event.target.checked })} />
                      <span>The roles above can also approve (a fallback when the named people are away).</span>
                    </label>
                  )}
                </fieldset>
              )}
              {weakRoles.length > 0 && (
                <p className="rw-warning" role="note">
                  {weakRoles.map((choice) => choice.name).join(', ')} {weakRoles.length === 1 ? 'does' : 'do'} not have the Review: publish permission yet, so {weakRoles.length === 1 ? 'it' : 'they'} could not approve. Grant it on the Permissions tab.
                </p>
              )}
            </li>
          )
        })}
      </ol>
      <button type="button" className="eg-roles-btnSecondary" disabled={disabled || !canAddStep(draft.steps)} onClick={() => onChange({ ...draft, steps: [...draft.steps, emptyStep()] })}>
        + Add step
      </button>

      {(showProblems ? problems : []).length > 0 && (
        <ul className="rw-problems" role="alert">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {error && (
        <div className="eg-roles-error" role="alert">
          {error}
        </div>
      )}

      {canEdit && (
        <div className="rw-actions">
          <button type="submit" className="eg-roles-btnPrimary" disabled={busy}>
            {busy ? 'Saving...' : saveLabel}
          </button>
          {onCancel && (
            <button type="button" className="eg-roles-btnSecondary" disabled={busy} onClick={onCancel}>
              Cancel
            </button>
          )}
          {onDelete && (
            <button type="button" className="eg-roles-btnDanger" disabled={busy} onClick={onDelete}>
              {confirmDelete ? 'Confirm delete?' : 'Delete'}
            </button>
          )}
        </div>
      )}
    </form>
  )
}

/**
 * The Approval workflows tab on the Roles page: named multi-step review flows per content type.
 * Every write goes through /api/approval-workflows, which only admins may write to; the same
 * rules the form checks are checked again on the server.
 */
export function ApprovalWorkflowsPanel({ workflows: initial, roles, people = [], sections = {}, canEdit, approvalEnabled }: Props) {
  const t = useAdminT()
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>(initial)
  const [drafts, setDrafts] = useState<Record<number, WorkflowDraft>>({})
  const [creating, setCreating] = useState<WorkflowDraft | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [confirmingDelete, setConfirmingDelete] = useState<number | null>(null)
  /** After an active workflow is saved: how many documents of its content type are in review. */
  const [offer, setOffer] = useState<{ id: number; collection: ApprovalCollection; count: number } | null>(null)
  const [moving, setMoving] = useState(false)

  const choices = useMemo(() => roleChoices(roles), [roles])
  const knownRoles = useMemo(() => ['admin', ...choices.map((choice) => choice.slug)], [choices])
  const summaries = useMemo(
    () => workflows.map((workflow) => ({ id: workflow.id, collection: String(workflow.collection ?? ''), active: workflow.active === true })),
    [workflows],
  )
  const setError = (key: string, message: string | null) => setErrors((prev) => ({ ...prev, [key]: message }))

  const request = useCallback(async (url: string, method: string, body?: unknown): Promise<{ ok: boolean; body: unknown }> => {
    try {
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const parsed = (await res.json().catch((): null => null)) as unknown
      return { ok: res.ok, body: parsed }
    } catch {
      return { ok: false, body: null }
    }
  }, [])

  const create = async () => {
    if (!creating) return
    setBusyId(-1)
    setError('new', null)
    const result = await request(ENDPOINT, 'POST', payloadFromDraft(creating))
    setBusyId(null)
    const doc = result.ok ? unwrapDoc<WorkflowRecord>(result.body) : null
    if (!doc) {
      setError('new', errorMessageFrom(result.body, 'Could not create the workflow. Check your connection and try again.'))
      return
    }
    setWorkflows((prev) => [...prev, doc])
    setCreating(null)
  }

  const save = async (id: number) => {
    const draft = drafts[id]
    if (!draft) return
    setBusyId(id)
    setError(String(id), null)
    const result = await request(`${ENDPOINT}/${id}`, 'PATCH', payloadFromDraft(draft))
    setBusyId(null)
    const doc = result.ok ? unwrapDoc<WorkflowRecord>(result.body) : null
    if (!doc) {
      setError(String(id), errorMessageFrom(result.body, 'Could not save the workflow. Check your connection and try again.'))
      return
    }
    setWorkflows((prev) => prev.map((workflow) => (workflow.id === id ? doc : workflow)))
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setOffer(null)
    if (doc.active === true && isApprovalCollection(doc.collection)) {
      // Documents already in review keep their step. Offer to move them to the first step of this flow.
      const counted = await request(`/api/admin-review-move?collection=${encodeURIComponent(doc.collection)}`, 'GET')
      const count = Number((counted.body as { count?: unknown } | null)?.count ?? 0)
      if (counted.ok && count > 0) setOffer({ id, collection: doc.collection, count })
    }
  }

  const moveInReview = async () => {
    if (!offer) return
    setMoving(true)
    const result = await request('/api/admin-review-move', 'POST', { collection: offer.collection })
    setMoving(false)
    if (result.ok) setOffer(null)
    else setError(String(offer.id), errorMessageFrom(result.body, 'Could not move the documents in review. Try again.'))
  }

  const remove = async (id: number) => {
    if (confirmingDelete !== id) {
      setConfirmingDelete(id)
      return
    }
    setBusyId(id)
    setError(String(id), null)
    const result = await request(`${ENDPOINT}/${id}`, 'DELETE')
    setBusyId(null)
    setConfirmingDelete(null)
    if (!result.ok) {
      setError(String(id), errorMessageFrom(result.body, 'Could not delete the workflow.'))
      return
    }
    setWorkflows((prev) => prev.filter((workflow) => workflow.id !== id))
  }

  return (
    <div className="rw-panel">
      <div className="rw-intro">
        <p>
          An approval workflow sends content through named steps, each approved by the roles you choose. A content type with an active workflow uses it instead of the single approvals count in the Content approval rules.
        </p>
        {!approvalEnabled && (
          <p className="rw-warning" role="note">
            Content approval is switched off, so workflows are not applied yet. Turn it on with the form above.
          </p>
        )}
        {canEdit && !creating && (
          <button type="button" className="eg-roles-btnPrimary" onClick={() => setCreating(emptyDraft())}>
            + New workflow
          </button>
        )}
      </div>

      {creating && (
        <section className="rw-new" aria-label={t('aria.workflow.new')}>
          <h2>New workflow</h2>
          <WorkflowForm
            draft={creating}
            choices={choices}
            people={people}
            sections={sections}
            knownRoles={knownRoles}
            others={summaries}
            canEdit={canEdit}
            busy={busyId === -1}
            error={errors.new ?? null}
            saveLabel="Create workflow"
            onChange={setCreating}
            onSave={() => void create()}
            onCancel={() => {
              setCreating(null)
              setError('new', null)
            }}
          />
        </section>
      )}

      {workflows.length === 0 && !creating && (
        <EmptyState
          art="automate"
          title="No approval workflows yet."
          hint="Content types without one use the approvals count in the Content approval rules."
          action={canEdit ? <button type="button" className="btn btn--primary" onClick={() => setCreating(emptyDraft())}>New workflow</button> : undefined}
        />
      )}

      {workflows.map((workflow) => {
        const draft = drafts[workflow.id] ?? draftFromRecord(workflow)
        const title = `${workflow.name || `Workflow ${workflow.id}`} - ${COLLECTION_LABELS[draft.collection]}${workflow.active ? '' : ' (off)'}`
        return (
          <CollapsibleCard key={workflow.id} id={`roles-workflow-${workflow.id}`} title={title} className="rw-card">
            <p className="rw-hint rw-sentence">{flowSentence(draft, choices, people)}</p>
            <WorkflowForm
              draft={draft}
              choices={choices}
              people={people}
              sections={sections}
              knownRoles={knownRoles}
              others={summaries}
              canEdit={canEdit}
              busy={busyId === workflow.id}
              error={errors[String(workflow.id)] ?? null}
              saveLabel="Save workflow"
              onChange={(next) => setDrafts((prev) => ({ ...prev, [workflow.id]: next }))}
              onSave={() => void save(workflow.id)}
              onCancel={
                drafts[workflow.id]
                  ? () => {
                      setDrafts((prev) => {
                        const next = { ...prev }
                        delete next[workflow.id]
                        return next
                      })
                      setError(String(workflow.id), null)
                    }
                  : undefined
              }
              onDelete={() => void remove(workflow.id)}
              confirmDelete={confirmingDelete === workflow.id}
            />
            {offer && offer.id === workflow.id && (
              <div className="rw-offer" role="status">
                <p>
                  {offer.count} {offer.count === 1 ? 'document is' : 'documents are'} in review ({COLLECTION_LABELS[offer.collection]}) at the step {offer.count === 1 ? 'it was' : 'they were'} at before this change. Move {offer.count === 1 ? 'it' : 'them'} to step 1 of this workflow? Approvals are cleared and each one gets a history row.
                </p>
                <button type="button" className="eg-roles-btnPrimary" disabled={moving} onClick={() => void moveInReview()}>
                  {moving ? 'Moving...' : 'Move to step 1'}
                </button>
                <button type="button" className="eg-roles-btnSecondary" disabled={moving} onClick={() => setOffer(null)}>
                  Leave them where they are
                </button>
              </div>
            )}
          </CollapsibleCard>
        )
      })}
    </div>
  )
}
