'use client'

import { useRouter } from 'next/navigation'
import { useState, type ComponentType } from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { ApprovalTaskActions } from '@/features/automations/ui/ApprovalTaskActions'

import type { HomeTask } from './homeTasks'
import { isOverdue, type CardKind, type Person } from './logic'

export type TaskActionsProps = { task: Pick<HomeTask, 'id' | 'title' | 'href' | 'meta'>; onDone: () => void }

/** Kinds of task that are answered with their own buttons instead of a "complete" tick box. */
const ACTIONS_BY_KIND: Partial<Record<CardKind, ComponentType<TaskActionsProps>>> = { approval: ApprovalTaskActions }

type Props = { tasks: HomeTask[]; people: Person[]; me: { id: number; isAdmin: boolean }; taskboardOn: boolean }

/** The homepage task list: tick a task off, open the screen it is about, and (admins) give it to someone else. */
export function HomeTaskList({ tasks, people, me, taskboardOn }: Props) {
  const t = useAdminT()
  const router = useRouter()
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')
  const today = new Date().toISOString().slice(0, 10)

  const post = async (cardId: number, body: Record<string, unknown>): Promise<void> => {
    setBusy(cardId)
    setError('')
    try {
      const res = await fetch('/api/admin-taskboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, cardId }) })
      if (!res.ok) setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? t('tb.failed'))
      // The list is rendered by the server, so it is read again rather than guessed here.
      router.refresh()
    } catch {
      setError(t('tb.failed'))
    } finally {
      setBusy(null)
    }
  }

  // Someone is waiting on an approval, so the ones for this person come first.
  const waitingOnMe = (task: HomeTask) => Number(task.kind === 'approval' && task.assigneeId === me.id)
  const open = tasks.filter((task) => !task.done).sort((a, b) => waitingOnMe(b) - waitingOnMe(a))
  const done = tasks.filter((task) => task.done)
  const percent = Math.round((done.length / tasks.length) * 100)

  const row = (task: HomeTask) => {
    const Actions = ACTIONS_BY_KIND[task.kind]
    return (
      <li key={task.id} className="eg-gs-item">
        <div className="eg-gs-itemContent">
          {task.kind === 'approval' ? (
            <span className="eg-gs-itemTitle">{task.title}</span>
          ) : (
            <label className="eg-gs-itemLabel">
              <input type="checkbox" className="eg-gs-itemCheckbox" checked={task.done} disabled={busy === task.id} onChange={(e) => void post(task.id, { action: e.target.checked ? 'complete-task' : 'reopen-task' })} />
              <span className="eg-gs-itemTitle">{task.title}</span>
            </label>
          )}
          {task.description && !task.done ? <p className="eg-gs-itemHelp">{task.description}</p> : null}
          {task.dueDate && !task.done ? <p className="eg-gs-itemHelp">{isOverdue(task, today) ? t('tb.overdue') : t('tb.due')} {task.dueDate}</p> : null}
        </div>
        {!task.done ? (
          <div className="eg-gs-itemActions">
            {me.isAdmin && task.kind !== 'approval' ? (
              <select className="eg-gs-itemAssignee" aria-label={`${t('tb.field.assignedTo')}: ${task.title}`} value={task.assigneeId ?? ''} disabled={busy === task.id} onChange={(e) => void post(task.id, { action: 'assign-task', assigneeId: e.target.value || null })}>
                <option value="">{t('tb.nobody')}</option>
                {people.map((person) => <option key={person.id} value={person.id}>{person.name || person.email}</option>)}
              </select>
            ) : null}
            {task.href ? <AdminLink path={task.href} className="eg-gs-itemLink" aria-label={`Open: ${task.title}`}>Open</AdminLink> : null}
            {/* Only the person an approval is for gets its buttons; the server checks again. */}
            {Actions && task.assigneeId === me.id ? <Actions task={task} onDone={() => router.refresh()} /> : null}
          </div>
        ) : null}
      </li>
    )
  }

  return (
    <div className="eg-gs-card">
      <p className="eg-gs-subtitle">{done.length} of {tasks.length} tasks complete</p>
      <div className="eg-gs-progressContainer">
        <div className="eg-gs-progressBar"><div className="eg-gs-progressFill" style={{ width: `${percent}%` }} /></div>
        <span className="eg-gs-progressLabel">{percent}%</span>
      </div>
      {error ? <p role="alert" className="eg-gs-error">{error}</p> : null}
      {open.length > 0 ? <ul className="eg-gs-items">{open.map(row)}</ul> : <p className="eg-gs-subtitle">{t('tb.mine.empty')}</p>}
      {done.length > 0 ? (
        <details className="eg-gs-done">
          <summary>Completed ({done.length})</summary>
          <ul className="eg-gs-items">{done.map(row)}</ul>
        </details>
      ) : null}
      {taskboardOn ? <AdminLink path={me.isAdmin ? '/taskboard' : '/my-tasks'} className="eg-gs-itemLink">{me.isAdmin ? t('tb.mine.openBoard') : t('tb.mine.link')}</AdminLink> : null}
    </div>
  )
}
