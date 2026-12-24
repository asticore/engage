'use client'

import React, { useEffect, useRef, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { BlockContext } from '@/lib/blockContext'
import { sampleCollectionFor } from '@/lib/blockContextFrom'

type Audience = '' | 'guests' | 'members'

type Stored = { picked: string; audience: Audience }

/** The saved choice for this page, or null when there is none or sessionStorage is not available. */
function readStored(key: string): Stored | null {
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Stored> | null
    if (!parsed || typeof parsed !== 'object') return null
    const audience: Audience = parsed.audience === 'guests' || parsed.audience === 'members' ? parsed.audience : ''
    return { picked: typeof parsed.picked === 'string' ? parsed.picked : '', audience }
  } catch {
    return null
  }
}

function writeStored(key: string, value: Stored) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be full or blocked: the picker still works, it just does not remember.
  }
}

/**
 * "Preview as": picks a real item (single, archive and sidebar kinds) and an audience (guest or member) so the
 * template's widgets show sample text on the canvas. Nothing is saved. Every site template kind has the audience
 * choice; only kinds with a sample collection also list items.
 */
export const PreviewAsPicker: React.FC<{ kind: unknown; onContext: (ctx: BlockContext | null) => void; storageKey?: string }> = ({ kind, onContext, storageKey }) => {
  const collection = sampleCollectionFor(kind)
  const [items, setItems] = useState<Array<{ id: number | string; title: string }>>([])
  const [picked, setPicked] = useState('')
  const [audience, setAudience] = useState<Audience>('')
  const [itemContext, setItemContext] = useState<BlockContext | null>(null)
  const [error, setError] = useState('')
  const t = useAdminT()
  const restoredRef = useRef('')

  // Loads the context of one sample item. Rejects when the item cannot be loaded.
  const fetchItem = (id: string): Promise<BlockContext | null> =>
    fetch(`/api/admin-template-sample?kind=${encodeURIComponent(String(kind))}&id=${encodeURIComponent(id)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(t('ve.x.previewAs.loadItemError')))))
      .then((d: { context?: BlockContext }) => d.context ?? null)

  // Keeps the choice for this page in sessionStorage, so a reload of the editor keeps the preview.
  const persist = (nextPicked: string, nextAudience: Audience) => {
    if (storageKey) writeStored(storageKey, { picked: nextPicked, audience: nextAudience })
  }

  // Sends the combined preview: the picked item's context plus the audience, or null when neither is set.
  const emit = (ctx: BlockContext | null, aud: Audience) => {
    if (!ctx && !aud) return onContext(null)
    onContext({ ...(ctx ?? {}), ...(aud ? { audience: aud } : {}) })
  }

  useEffect(() => {
    if (!collection) return
    let live = true
    fetch(`/api/admin-template-sample?kind=${encodeURIComponent(String(kind))}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(t('ve.x.previewAs.loadSamplesError')))))
      .then((d: { items?: Array<{ id: number | string; title: string }> }) => live && setItems(d.items ?? []))
      .catch((e: Error) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [kind, collection, t])

  // Restores the saved choice once per storage key and kind. A picked item waits until the collection is known.
  // A stored item that no longer loads is forgotten without a message, and the audience is kept.
  useEffect(() => {
    if (!storageKey) return
    const token = `${storageKey}|${String(kind)}`
    if (restoredRef.current === token) return
    restoredRef.current = token
    const stored = readStored(storageKey)
    if (!stored) return
    setAudience(stored.audience)
    if (!stored.picked || !collection) return emit(null, stored.audience)
    let live = true
    fetchItem(stored.picked)
      .then((ctx) => {
        if (!live) return
        setPicked(stored.picked)
        setItemContext(ctx)
        emit(ctx, stored.audience)
      })
      .catch(() => {
        if (!live) return
        setPicked('')
        setItemContext(null)
        persist('', stored.audience)
        emit(null, stored.audience)
      })
    return () => {
      live = false
    }
  }, [storageKey, kind, collection])

  const choose = (id: string) => {
    setPicked(id)
    setError('')
    persist(id, audience)
    if (!id) {
      setItemContext(null)
      return emit(null, audience)
    }
    fetchItem(id)
      .then((ctx) => {
        setItemContext(ctx)
        emit(ctx, audience)
      })
      .catch((e: Error) => setError(e.message))
  }

  const chooseAudience = (value: Audience) => {
    setAudience(value)
    persist(picked, value)
    emit(itemContext, value)
  }

  return (
    <span className="ve-preview-as-group">
      {collection ? (
        <label className="ve-preview-as">
          <span className="ve-preview-as__label">{t('ve.x.previewAs.label')}</span>
          <select className="ve-preview-as__select" value={picked} onChange={(e) => choose(e.target.value)}>
            <option value="">{t('ve.x.previewAs.noSample')}</option>
            {items.map((i) => (
              <option key={i.id} value={String(i.id)}>
                {i.title}
              </option>
            ))}
          </select>
          {error ? <span role="alert" className="ve-preview-as__error">{error}</span> : null}
        </label>
      ) : null}
      <label className="ve-preview-as">
        <span className="ve-preview-as__label">{t('siteTemplates.audienceLabel')}</span>
        <select className="ve-preview-as__select" aria-label={t('ve.x.previewAs.audienceAria')} value={audience} onChange={(e) => chooseAudience(e.target.value as Audience)}>
          <option value="">{t('ve.x.previewAs.anyVisitor')}</option>
          <option value="guests">{t('ve.x.previewAs.guest')}</option>
          <option value="members">{t('ve.x.previewAs.member')}</option>
        </select>
      </label>
    </span>
  )
}
