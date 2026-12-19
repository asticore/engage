'use client'

import { appConfirm } from '@/admin/components/AppDialog'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useEffect, useState } from 'react'

import { newClassId } from '@/features/themeStyles/classFromBlock'
import { sanitizeClassValue } from '@/features/themeStyles/sanitize'
import { CLASS_PROPS, LIMITS, type ClassProp, type ThemeClass } from '@/features/themeStyles/types'

import { SelectField, TextField } from './fields'

type Props = { classes: ThemeClass[]; onChange: (classes: ThemeClass[]) => void }

/** "Style classes": named looks saved once and applied from a block's Design panel. Editing one changes every block that uses it. */
export function ClassControls({ classes, onChange }: Props) {
  const t = useAdminT()
  const [newName, setNewName] = useState('')
  const [usage, setUsage] = useState<Record<string, number>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    void fetch('/api/admin-theme-class-usage', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { ok?: boolean; counts?: Record<string, number> } | null) => {
        if (live && body?.ok && body.counts) setUsage(body.counts)
      })
      .catch((): void => undefined)
    return () => {
      live = false
    }
  }, [])

  const patch = (id: string, changes: Partial<ThemeClass>) => onChange(classes.map((c) => (c.id === id ? { ...c, ...changes } : c)))
  const setDecl = (c: ThemeClass, prop: ClassProp, raw: string) => {
    const declarations = { ...c.declarations }
    const value = sanitizeClassValue(raw)
    if (value) declarations[prop] = value
    else delete declarations[prop]
    patch(c.id, { declarations })
  }
  const kindOptions = [
    { value: 'button' as const, label: t('themeClass.kind.button') },
    { value: 'card' as const, label: t('themeClass.kind.card') },
    { value: 'other' as const, label: t('themeClass.kind.other') },
  ]

  const remove = async (c: ThemeClass) => {
    const count = usage[c.id] ?? 0
    if (!(await appConfirm(t('themeClass.delete.confirm', { name: c.name, count }), { danger: true }))) return
    setError('')
    if (count > 0) {
      try {
        const res = await fetch('/api/admin-theme-class-usage', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: c.id }),
        })
        const body = (await res.json().catch((): null => null)) as { ok?: boolean } | null
        if (!res.ok || !body?.ok) return setError(t('themeClass.delete.failed'))
      } catch {
        return setError(t('themeClass.delete.failed'))
      }
    }
    onChange(classes.filter((x) => x.id !== c.id))
  }

  return (
    <div>
      <h3 className="ts-section">{t('themeClass.title')}</h3>
      <p className="ts-help">{t('themeClass.help')}</p>
      {error && <p role="alert" className="ts-notice ts-notice--error">{error}</p>}
      <div className="ts-list" style={{ marginTop: 8 }}>
        {classes.length === 0 && <p className="ts-help">{t('themeClass.empty')}</p>}
        {classes.map((c) => (
          <section key={c.id} className="ts-item" aria-label={c.name}>
            <div className="ts-item__head">
              <h3 className="ts-item__title">{c.name}</h3>
              <span className="ts-help">{t('themeClass.usedBy', { count: usage[c.id] ?? 0 })}</span>
              <button type="button" className="ts-btn ts-btn--danger" aria-label={t('aria.delete', { name: c.name })} onClick={() => void remove(c)}>{t('themeClass.delete')}</button>
            </div>
            <div className="ts-grid">
              <TextField label={t('themeClass.name')} value={c.name} maxLength={LIMITS.name} onChange={(name) => patch(c.id, { name: name || c.id })} />
              <SelectField label={t('themeClass.kind')} value={c.kind} options={kindOptions} onChange={(kind) => patch(c.id, { kind })} />
              {CLASS_PROPS.map((prop) => (
                <TextField key={prop} label={prop} value={c.declarations[prop] ?? ''} maxLength={120} onChange={(v) => setDecl(c, prop, v)} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="ts-inline" style={{ marginTop: 12 }}>
        <div style={{ minWidth: 200 }}>
          <TextField label={t('themeClass.name')} value={newName} maxLength={LIMITS.name} onChange={setNewName} />
        </div>
        <button
          type="button"
          className="ts-btn"
          style={{ alignSelf: 'flex-end' }}
          disabled={classes.length >= LIMITS.classes || !newName.trim()}
          onClick={() => {
            const id = newClassId(newName, classes.map((c) => c.id))
            onChange([...classes, { id, slug: id, name: newName.trim().slice(0, LIMITS.name), kind: 'other', declarations: {} }])
            setNewName('')
          }}
        >
          {t('themeClass.create')}
        </button>
      </div>
    </div>
  )
}
