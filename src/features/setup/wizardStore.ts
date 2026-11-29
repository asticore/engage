import { resolveD1Binding } from '@/cms/db/connect'

import { canFinish, type WizardFlow, type WizardState } from './wizard'

/** `eg_site_setup`: one row per scope ('install' or a site host). Bound statements only. */
export type SetupRow = { scope: string; status: 'open' | 'complete'; state: WizardState; completedAt: string | null }

type Raw = { scope: string; status: string; state: string | null; completed_at: string | null }

const toRow = (r: Raw): SetupRow => {
  let state: WizardState = {}
  try {
    state = r.state ? (JSON.parse(r.state) as WizardState) : {}
  } catch {
    state = {}
  }
  return { scope: r.scope, status: r.status === 'complete' ? 'complete' : 'open', state, completedAt: r.completed_at }
}

export const flowOf = (scope: string): WizardFlow => (scope === 'install' ? 'install' : 'site')

export async function readSetup(scope: string): Promise<SetupRow | null> {
  const d1 = await resolveD1Binding()
  const raw = await d1.prepare('SELECT scope, status, state, completed_at FROM `eg_site_setup` WHERE scope = ?').bind(scope).first<Raw>()
  return raw ? toRow(raw) : null
}

/** True while the first-install wizard is still open or has never started on a fresh install. */
export async function installSetupOpen(): Promise<boolean> {
  const row = await readSetup('install').catch((): null => null)
  return row === null ? true : row.status !== 'complete'
}

/** Saves the state of an open run. A completed run is locked: this never changes it. */
export async function saveSetup(scope: string, state: WizardState): Promise<boolean> {
  const d1 = await resolveD1Binding()
  const now = new Date().toISOString()
  const result = await d1
    .prepare(
      "INSERT INTO `eg_site_setup` (scope, status, state, created_at, updated_at) VALUES (?, 'open', ?, ?, ?) " +
        "ON CONFLICT(scope) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at WHERE `eg_site_setup`.status != 'complete'",
    )
    .bind(scope, JSON.stringify(state), now, now)
    .run()
  return (result.meta?.changes ?? 0) > 0
}

/** Locks the run for good. False when it is not finished yet. */
export async function completeSetup(scope: string): Promise<boolean> {
  const row = await readSetup(scope)
  if (!row || row.status === 'complete' || !canFinish(flowOf(scope), row.state)) return false
  const d1 = await resolveD1Binding()
  const now = new Date().toISOString()
  const result = await d1
    .prepare("UPDATE `eg_site_setup` SET status = 'complete', completed_at = ?, updated_at = ? WHERE scope = ? AND status != 'complete'")
    .bind(now, now, scope)
    .run()
  return (result.meta?.changes ?? 0) === 1
}
