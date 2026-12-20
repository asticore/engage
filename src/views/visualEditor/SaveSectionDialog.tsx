'use client'

import React, { useEffect, useRef, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { SectionNode } from '@/lib/sectionTree'

import { TEMPLATES_CHANGED_EVENT } from './TemplateBrowser'
import { stripEditorIds } from './treeOps'

/**
 * The small "Save section" popup: it asks for a name and saves the selected section as a reusable section,
 * so it can be added to other pages from the Blocks tab. Editor ids are not copied.
 */
export const SaveSectionDialog: React.FC<{ section: SectionNode; onClose: () => void }> = ({ section, onClose }) => {
  const t = useAdminT()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError(t('ve.sec.nameRequired'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/reusable-sections', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, description: 'Saved from the visual editor', blocks: stripEditorIds([section]) }),
      })
      if (res.status === 401 || res.status === 403) throw new Error(t('ve.sec.noPermission'))
      if (!res.ok) throw new Error(t('ve.sec.saveFailed'))
      window.dispatchEvent(new CustomEvent(TEMPLATES_CHANGED_EVENT))
      setDone(true)
    } catch (err) {
      setError((err as Error)?.message || t('ve.sec.saveFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ve-modal-overlay" role="presentation" onClick={onClose}>
      <div className="ve-modal ve-tpl-dialog" role="dialog" aria-modal="true" aria-labelledby="ve-save-section-title" onClick={(e) => e.stopPropagation()}>
        <div className="ve-modal__header">
          <strong id="ve-save-section-title">{t('ve.sec.saveSection')}</strong>
          <button type="button" className="ve-btn ve-btn--ghost ve-btn--icon" aria-label={t('common.close')} onClick={onClose}>
            x
          </button>
        </div>
        {done ? (
          <div className="ve-modal__body ve-tpl-dialog__form">
            <p role="status">{t('ve.sec.saved')}</p>
            <div className="ve-tpl-dialog__actions">
              <button type="button" className="ve-btn ve-btn--primary" onClick={onClose}>
                {t('common.close')}
              </button>
            </div>
          </div>
        ) : (
          <form className="ve-modal__body ve-tpl-dialog__form" onSubmit={submit}>
            <p className="ve-tpl-dialog__desc">{t('ve.sec.saveDesc')}</p>
            <label>
              {t('ve.sec.nameLabel')}
              <input ref={inputRef} type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={t('ve.sec.namePlaceholder')} />
            </label>
            {error && <p role="alert" className="ve-tpl-dialog__error">{error}</p>}
            <div className="ve-tpl-dialog__actions">
              <button type="button" className="ve-btn" onClick={onClose}>
                {t('common.cancel')}
              </button>
              <button type="submit" className="ve-btn ve-btn--primary" disabled={busy}>
                {busy ? t('ve.top.saving') : t('common.save')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
