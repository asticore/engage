'use client'

import { useRouter } from 'next/navigation'
import { useState, type ComponentType } from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { ProgressBar } from '@/admin/ui/ProgressMeter'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { ApprovalTaskActions } from '@/features/automations/ui/ApprovalTaskActions'

import type { HomeTask } from './homeTasks'
import { SitePath } from '@/features/gettingStarted/SitePath'
import { buildPath } from '@/features/gettingStarted/path'

import { canDecideReassign, initiatorId, isOverdue, pendingReassign, type CardKind, type Person } from './logic'
import { TaskDialog } from './TaskDialog'

export type TaskActionsProps = { task: Pick<HomeTask, 'id' | 'title' | 'href' | 'meta'>; onDone: () => void }

/** Kinds of task that are answered with their own buttons instead of a "complete" tick box. */
const ACTIONS_BY_KIND: Partial<Record<CardKind, ComponentType<TaskActionsProps>>> = { approval: ApprovalTaskActions }

/** A document waiting for approval that has no task of its own. */
export type ReviewItem = { collection: string; id: number; title: string; href: string; requestedBy: string; requestedById?: number; assignedTo?: string }

type Filter = 'open' | 'mine' | 'started' | 'done'
const FILTERS: [Filter, string][] = [['open', 'Open'], ['mine', 'To do'], ['started', 'Started by me'], ['done', 'Completed']]

type Props = { tasks: HomeTask[]; people: Person[]; me: { id: number; isAdmin: boolean }; taskboardOn: boolean; reviews?: ReviewItem[] }

/** The homepage task list: filter it, open a task's details, tick it off, or ask for someone else to take it. */
export function HomeTaskList({ tasks, people, me, taskboardOn, reviews = [] }: Props) {
  const t = useAdminT()
  const router = useRouter()
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('open')
  const [openId, setOpenId] = useState<number | null>(null)
  const today = new Date().toISOString().slice(0, 10)
  const nameOf = (id: number | null) => {
    if (id === null) return t('tb.nobody')
    const person = people.find((p) => p.id === id)
    return person ? person.name || person.email : 'Someone'
  }

  const post = async (cardId: number, url: string, body: Record<string, unknown>): Promise<void> => {
    setBusy(cardId)
    setError('')
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!res.ok) setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? t('tb.failed'))
      // The list is rendered by the server, so it is read again rather than guessed here.
      router.refresh()
    } catch {
      setError(t('tb.failed'))
    } finally {
      setBusy(null)
    }
  }
  const act = (cardId: number, body: Record<string, unknown>) => post(cardId, '/api/admin-taskboard', { ...body, cardId })
  // A content approval is handed over through the review itself, which asks the new person to approve.
  const reassign = (task: HomeTask, value: string) =>
    task.kind === 'approval'
      ? post(task.id, '/api/admin-review', { collection: task.meta.collection, id: task.meta.docId, action: 'reassign', assignTo: value ? Number(value) : null })
      : act(task.id, { action: 'assign-task', assigneeId: value || null })

  // An admin sees the setup steps as the site path; a step handed to someone else, or waiting to be, stays in the list too.
  const path = me.isAdmin ? buildPath(tasks) : []
  const onPath = new Set(path.flatMap((stage) => stage.steps).filter((step) => (step.assigneeId === me.id || step.assigneeId === null) && !pendingReassign(step)).map((step) => step.id))
  const listed = tasks.filter((task) => !onPath.has(task.id))

  const mine = (task: HomeTask) => task.assigneeId === me.id || canDecideReassign(task, me)
  // Someone is waiting on an approval, so the ones for this person come first.
  const waitingOnMe = (task: HomeTask) => Number(canDecideReassign(task, me) || (task.kind === 'approval' && task.assigneeId === me.id))
  const open = listed.filter((task) => !task.done).sort((a, b) => waitingOnMe(b) - waitingOnMe(a))
  const done = listed.filter((task) => task.done)
  const shown: Record<Filter, HomeTask[]> = {
    open,
    mine: open.filter(mine),
    started: open.filter((task) => initiatorId(task) === me.id),
    done,
  }
  const shownReviews: Record<Filter, ReviewItem[]> = {
    open: reviews,
    // With no task of its own, a review is for whoever may act on it, unless they sent it.
    mine: reviews.filter((r) => r.requestedById !== me.id),
    started: reviews.filter((r) => r.requestedById === me.id),
    done: [],
  }
  const percent = listed.length ? Math.round((done.length / listed.length) * 100) : 0
  const selected = tasks.find((task) => task.id === openId) ?? null

  const pendingLine = (task: HomeTask) => {
    const pending = pendingReassign(task)
    if (!pending) return null
    return (
      <div className="eg-gs-pending">
        <p className="eg-gs-itemHelp">Waiting for approval: {nameOf(pending.by)} asked to give this to {nameOf(pending.to)}.</p>
        {canDecideReassign(task, me) ? (
          <div className="eg-gs-itemActions">
            <button type="button" className="btn btn--primary" disabled={busy === task.id} onClick={() => void act(task.id, { action: 'approve-reassign' })}>Approve</button>
            <button type="button" className="btn" disabled={busy === task.id} onClick={() => void act(task.id, { action: 'reject-reassign' })}>Decline</button>
          </div>
        ) : null}
      </div>
    )
  }

  const assigneeSelect = (task: HomeTask) =>
    me.isAdmin || task.assigneeId === me.id || initiatorId(task) === me.id ? (
      <select className="eg-gs-itemAssignee" aria-label={`${t('tb.field.assignedTo')}: ${task.title}`} value={(pendingReassign(task)?.to ?? task.assigneeId) ?? ''} disabled={busy === task.id} onChange={(e) => void reassign(task, e.target.value)}>
        <option value="">{t('tb.nobody')}</option>
        {people.map((person) => <option key={person.id} value={person.id}>{person.name || person.email}</option>)}
      </select>
    ) : null

  // Only the person an approval is for gets its buttons; the server checks again.
  const approvalActions = (task: HomeTask) => {
    const Actions = ACTIONS_BY_KIND[task.kind]
    return Actions && !task.done && task.assigneeId === me.id ? <Actions task={task} onDone={() => router.refresh()} /> : null
  }

  const row = (task: HomeTask) => (
    <li key={task.id} className="eg-gs-item">
      <div className="eg-gs-itemContent">
        <div className="eg-gs-itemLabel">
          {task.kind !== 'approval' ? (
            <input type="checkbox" className="eg-gs-itemCheckbox" aria-label={`Complete: ${task.title}`} checked={task.done} disabled={busy === task.id || (!me.isAdmin && task.assigneeId !== me.id)} onChange={(e) => void act(task.id, { action: e.target.checked ? 'complete-task' : 'reopen-task' })} />
          ) : null}
          <button type="button" className="eg-gs-itemTitle eg-gs-titleButton" aria-haspopup="dialog" onClick={() => setOpenId(task.id)}>{task.title}</button>
        </div>
        {!task.done ? <p className="eg-gs-itemHelp">{t('tb.field.assignedTo')}: {nameOf(task.assigneeId)}</p> : null}
        {task.dueDate && !task.done ? <p className="eg-gs-itemHelp">{isOverdue(task, today) ? t('tb.overdue') : t('tb.due')} {task.dueDate}</p> : null}
        {!task.done ? pendingLine(task) : null}
      </div>
      <div className="eg-gs-itemActions">
        <button type="button" className="eg-gs-itemLink eg-gs-titleButton" aria-haspopup="dialog" aria-label={`Details: ${task.title}`} onClick={() => setOpenId(task.id)}>Details</button>
        {approvalActions(task)}
      </div>
    </li>
  )

  const reviewRow = (review: ReviewItem) => (
    <li key={`${review.collection}:${review.id}`} className="eg-gs-item">
      <div className="eg-gs-itemContent">
        <span className="eg-gs-itemTitle">{review.title}</span>
        <p className="eg-gs-itemHelp">Waiting for approval. Sent by {review.requestedBy}{review.assignedTo ? `, handed to ${review.assignedTo}` : ''}.</p>
      </div>
      <div className="eg-gs-itemActions">
        <a href={review.href} className="eg-gs-itemLink" aria-label={`Open: ${review.title}`}>Open</a>
      </div>
    </li>
  )

  return (
    <>
    {path.length > 0 ? <SitePath stages={path} busy={busy} onDone={(id) => void act(id, { action: 'complete-task' })} onReopen={(id) => void act(id, { action: 'reopen-task' })} assignee={assigneeSelect} /> : null}
    <div className="eg-gs-card">
      {listed.length > 0 ? (
        <>
          <p className="eg-gs-subtitle">{done.length} of {listed.length} tasks complete</p>
          <div className="eg-gs-progressContainer">
            <ProgressBar label="Tasks complete" value={done.length} max={listed.length} />
            <span className="eg-gs-progressLabel">{percent}%</span>
          </div>
        </>
      ) : null}
      <div className="eg-gs-filters" role="group" aria-label="Show tasks">
        {FILTERS.map(([value, label]) => (
          <button key={value} type="button" className="eg-gs-filter" aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {label} ({shown[value].length + shownReviews[value].length})
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="eg-gs-error">{error}</p> : null}
      {shown[filter].length + shownReviews[filter].length > 0 ? (
        <ul className="eg-gs-items">
          {shownReviews[filter].map(reviewRow)}
          {shown[filter].map(row)}
        </ul>
      ) : (
        <p className="eg-gs-subtitle">No tasks here.</p>
      )}
      {taskboardOn ? <AdminLink path={me.isAdmin ? '/taskboard' : '/my-tasks'} className="eg-gs-itemLink">{me.isAdmin ? t('tb.mine.openBoard') : t('tb.mine.link')}</AdminLink> : null}
      {selected ? (
        <TaskDialog title={selected.title} onClose={() => setOpenId(null)}>
          {selected.description ? <p className="eg-gs-dialogText">{selected.description}</p> : null}
          <dl className="eg-gs-facts">
            <dt>Status</dt>
            <dd>{selected.done ? 'Completed' : pendingReassign(selected) || selected.kind === 'approval' ? 'Waiting for approval' : 'Open'}</dd>
            <dt>Started by</dt>
            <dd>{initiatorId(selected) === null ? 'Site setup' : nameOf(initiatorId(selected))}</dd>
            <dt>{t('tb.field.assignedTo')}</dt>
            <dd>{!selected.done && assigneeSelect(selected) ? assigneeSelect(selected) : nameOf(selected.assigneeId)}</dd>
            {selected.dueDate ? (<><dt>{t('tb.due')}</dt><dd>{selected.dueDate}</dd></>) : null}
            <dt>Priority</dt>
            <dd>{selected.priority}</dd>
          </dl>
          {error ? <p role="alert" className="eg-gs-error">{error}</p> : null}
          {!selected.done ? pendingLine(selected) : null}
          {approvalActions(selected)}
          {selected.href ? <AdminLink path={selected.href} className="eg-gs-itemLink" aria-label={`Open: ${selected.title}`}>Open</AdminLink> : null}
        </TaskDialog>
      ) : null}
    </div>
    </>
  )
}
