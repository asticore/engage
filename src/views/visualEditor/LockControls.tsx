'use client'

import { LockIcon } from './icons'
import React from 'react'

import type { LockEntry, LockMode } from '@/features/roles/locks'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import type { EffectiveLock } from './lockState'

export type LockUi = {
  /** What applies to the selected node for this person (null = not locked). */
  lock: EffectiveLock | null
  /** The node's own stored lock entry, if any. */
  entry?: LockEntry
  /** False for a top-level block that has not been saved yet (no stable id to lock). */
  hasKey: boolean
  /** May this person create/change/remove the node's own lock? */
  canEditLock: boolean
  textFields: { name: string; label: string }[]
  roleChoices: string[]
  onChangeLock: (entry: LockEntry | null) => void
}

/**
 * Lock status plus, for permitted roles, the Lock/Unlock control. Everyone else just sees the lock.
 * The control folds into one line ("Lock: Unlocked") so it never sits above the content fields people edit most.
 */
export const LockControls: React.FC<{ ui: LockUi }> = ({ ui }) => {
  const t = useAdminT()
  const { lock, entry, canEditLock } = ui
  const mode: LockMode | 'none' = entry?.mode ?? 'none'
  const set = (next: Partial<LockEntry> & { mode: LockMode }) =>
    ui.onChangeLock({ unlockRoles: entry?.unlockRoles ?? [], editableProps: entry?.editableProps ?? [], ...entry, ...next })
  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value])
  const modeLabel = (m: LockMode | 'none') => t(m === 'full' ? 've.lock.full' : m === 'structure' ? 've.lock.structure' : m === 'saved' ? 've.lock.saved' : 've.lock.unlocked')

  if (!lock && !canEditLock) return null
  return (
    <div className="ve-lock" data-testid="ve-lock">
      {lock && (
        <p className="ve-lock__status">
          <LockIcon />{' '}
          {lock.source === 'inherited' ? `${t('ve.lock.inherited')} ` : lock.source === 'document' ? `${t('ve.lock.document')} ` : ''}
          {lock.mode === 'full' ? t('ve.lock.statusFull') : t('ve.lock.statusStructure')}{' '}
          {lock.blocked
            ? lock.unlockRoles.length > 0
              ? t('ve.lock.unlockRoles', { roles: lock.unlockRoles.join(', ') })
              : t('ve.lock.adminsOnly')
            : t('ve.lock.youMayEdit')}
        </p>
      )}
      {canEditLock && !ui.hasKey && <p className="ve-panel__hint">{t('ve.lock.saveFirst')}</p>}
      {canEditLock && ui.hasKey && (
        <details className="ve-lock__details" open={Boolean(entry)}>
          <summary className="ve-lock__summary">{t('ve.lock.summary', { mode: modeLabel(mode) })}</summary>
          <div className="ve-lock__form">
            <label>
              {t('ve.lock.label')}{' '}
              <select value={mode} onChange={(e) => (e.target.value === 'none' ? ui.onChangeLock(null) : set({ mode: e.target.value as LockMode }))}>
                <option value="none">{modeLabel('none')}</option>
                <option value="structure">{modeLabel('structure')}</option>
                <option value="saved">{modeLabel('saved')}</option>
                <option value="full">{modeLabel('full')}</option>
              </select>
            </label>
            {entry && entry.mode === 'structure' && (
              <fieldset className="ve-lockset">
                <legend>{t('ve.lock.editableText')}</legend>
                {ui.textFields.map((f) => (
                  <label key={f.name} className="ve-lock__check">
                    <input type="checkbox" checked={entry.editableProps.includes(f.name)} onChange={() => set({ mode: 'structure', editableProps: toggle(entry.editableProps, f.name) })} /> {f.label}
                  </label>
                ))}
              </fieldset>
            )}
            {entry && (
              <fieldset className="ve-lockset">
                <legend>{t('ve.lock.unlockRolesLegend')}</legend>
                {ui.roleChoices.map((r) => (
                  <label key={r} className="ve-lock__check">
                    <input type="checkbox" checked={entry.unlockRoles.includes(r)} onChange={() => set({ mode: entry.mode, unlockRoles: toggle(entry.unlockRoles, r) })} /> {r}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        </details>
      )}
    </div>
  )
}
