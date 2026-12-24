'use client'

import { toast } from '@/admin/ui/toast'
import React, { useCallback, useEffect, useState } from 'react'

import { confirmInPage } from '@/admin/ui/inPageDialog'

import { automationSentence, blankStep, STEP_LABELS, type AutomationInput, type Person } from '../model'
import { RECIPE_GROUPS, RECIPES } from '../recipes'
import { FlowBuilder } from './FlowBuilder'
import './automations.css'

type RunRow = { id: number; automationId: number; status: 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped'; step: number; error: string; title: string; startedAt: string; finishedAt: string | null }
type Saved = AutomationInput & { id: number; nextRunAt: string | null; failures: number }
type Data = { automations: Saved[]; recipes: Record<string, boolean>; runs: RunRow[]; people: Person[]; webhooks: Person[]; me: number; timeZone: string }

const STATUS: Record<RunRow['status'], string> = { queued: 'Starting', running: 'Working', waiting: 'Waiting for approval', done: 'Done', failed: 'Failed', stopped: 'Stopped' }
const ACTIVE: RunRow['status'][] = ['queued', 'running']

/** Settings > Automations: every automation as one sentence, ready-made starting points, the flow builder and the latest runs. */
export function AutomationsPanel() {
  const [data, setData] = useState<Data | null>(null)
  const [draft, setDraft] = useState<AutomationInput | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin-automations', { cache: 'no-store', credentials: 'include' })
      if (!res.ok) throw new Error()
      setData((await res.json()) as Data)
    } catch {
      setLoadFailed(true)
      toast({ text: 'Could not load the automations. Reload the page to try again.', error: true })
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  // While something is working, look again now and then so the list moves on by itself.
  const working = data?.runs.some((r) => ACTIVE.includes(r.status)) ?? false
  useEffect(() => {
    if (!working) return
    const timer = setInterval(() => void load(), 20_000)
    return () => clearInterval(timer)
  }, [working, load])

  const post = async (payload: Record<string, unknown>, done: string): Promise<boolean> => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin-automations', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        toast({ text: body.error ?? 'That did not work. Try again.', error: true })
        return false
      }
      toast({ text: done })
      await load()
      return true
    } catch {
      toast({ text: 'Could not reach the site. Check your connection and try again.', error: true })
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!data) return <p className="text-muted">{loadFailed ? 'Could not load the automations. Reload the page to try again.' : 'Loading...'}</p>

  const when = (iso: string): string => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: data.timeZone })

  if (draft) {
    return (
      <div className="au">
        <FlowBuilder
          draft={draft}
          people={data.people}
          webhooks={data.webhooks}
          me={data.me}
          timeZone={data.timeZone}
          busy={busy}
          onChange={setDraft}
          onCancel={() => setDraft(null)}
          onSave={async () => { if (await post({ action: 'save', automation: draft }, draft.enabled ? 'Saved.' : 'Saved. Turn it on in the list when you are ready.')) setDraft(null) }}
        />
      </div>
    )
  }

  const nameOf = (id: number): string => data.automations.find((a) => a.id === id)?.name ?? 'Deleted automation'
  return (
    <div className="au">
      <div className="au-bar">
        <button type="button" className="btn btn--primary" onClick={() => setDraft({ name: '', enabled: false, trigger: { kind: 'schedule', every: 'week', weekday: 1, day: 1, time: '09:00' }, steps: [blankStep('create_task')] })}>New automation</button>
      </div>

      {data.automations.length > 0 && (
        <ul className="au-list">
          {data.automations.map((a) => (
            <li key={a.id} className={a.enabled ? 'au-item' : 'au-item au-item--off'}>
              <div className="au-item__text">
                <strong>{a.name}</strong>
                <span>{automationSentence(a, data.people)}</span>
                <span className="text-muted">
                  {!a.enabled ? (a.failures > 0 ? 'Off, because it kept failing. See the latest runs below.' : 'Off') : a.nextRunAt ? `Next: ${when(a.nextRunAt)}` : a.trigger.kind === 'manual' ? 'Runs when you press Run now' : 'On'}
                </span>
              </div>
              <div className="au-item__buttons">
                {a.trigger.kind !== 'event' && <button type="button" className="btn" disabled={busy} onClick={() => post({ action: 'run', id: a.id }, `"${a.name}" is starting. An article takes a few minutes.`)}>Run now</button>}
                <button type="button" className="btn" onClick={() => setDraft(a)}>Edit</button>
                <button type="button" className="btn" disabled={busy} onClick={() => post({ action: 'toggle', id: a.id }, a.enabled ? 'Switched off.' : 'Switched on.')}>{a.enabled ? 'Turn off' : 'Turn on'}</button>
                <button type="button" className="btn" disabled={busy} onClick={async () => { if (await confirmInPage(`Delete "${a.name}" and its history?`)) void post({ action: 'delete', id: a.id }, 'Deleted.') }}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {RECIPE_GROUPS.map((group) => (
        <section key={group}>
          <h3 className="au-heading">{group}</h3>
          <div className="au-recipes">
            {RECIPES.filter((r) => r.group === group).map((r) => (
              <label key={r.key} className="au-recipe">
                <span className="au-recipe__head">
                  <strong>{r.title}</strong>
                  <input type="checkbox" role="switch" className="eg-switch" checked={data.recipes[r.key] === true} disabled={busy} onChange={(e) => post({ action: 'recipe', key: r.key, on: e.target.checked }, e.target.checked ? 'Switched on.' : 'Switched off.')} />
                </span>
                <span>{r.text}</span>
              </label>
            ))}
          </div>
        </section>
      ))}

      {data.runs.length > 0 && (
        <section>
          <h3 className="au-heading">Latest runs</h3>
          <ul className="au-runs">
            {data.runs.map((r) => {
              const step = data.automations.find((a) => a.id === r.automationId)?.steps[r.step]
              return (
                <li key={r.id}>
                  <span className={`au-status au-status--${r.status}`}>{STATUS[r.status]}</span>
                  <span className="au-runs__text">
                    {nameOf(r.automationId)}{r.title ? `: ${r.title}` : ''}
                    {ACTIVE.includes(r.status) && step ? <span className="text-muted"> ({STEP_LABELS[step.type].toLowerCase()})</span> : null}
                    {r.error ? <span className="au-runs__error">{r.error}</span> : null}
                  </span>
                  <span className="text-muted">{when(r.startedAt)}</span>
                  {r.status === 'waiting' || r.status === 'queued' ? <button type="button" className="btn" disabled={busy} onClick={() => post({ action: 'stop', id: r.id }, 'Stopped.')}>Stop</button> : null}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
