'use client'

import React, { useEffect, useMemo, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import type { SectionNode } from '@/lib/sectionTree'
import { renderTemplateThumbnail } from '@/views/visualEditor/templateThumbnail'

import type { LibraryItemRow } from '../types'
import type { Scheme } from '../website'

type Loaded = { title: string; style: string; pages: Array<{ slug: string; title: string; path: string; tree: unknown[] }>; schemes: Scheme[] }
type Built = { pages: Array<{ id: string; title: string; slug: string }>; templates: Array<{ id: string; title: string; kind: string }>; coloursApplied: boolean }

/**
 * Full-website example: shows every page of it, lets the person pick a colour scheme, then builds the pages as
 * drafts (and, when ticked, writes the scheme to the site's theme colours). The text and pictures are placeholders.
 */
export const WebsiteKitDialog: React.FC<{ item: LibraryItemRow; onClose: () => void }> = ({ item, onClose }) => {
  const t = useAdminT()
  const href = useAdminHref()
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scheme, setScheme] = useState('')
  const [applyColours, setApplyColours] = useState(true)
  const [busy, setBusy] = useState(false)
  const [built, setBuilt] = useState<Built | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/template-libraries/website?library=${encodeURIComponent(item.libraryId)}&item=${encodeURIComponent(item.slug)}`, { credentials: 'include' })
      .then(async (res) => {
        const json = (await res.json().catch((): null => null)) as ({ ok?: boolean; error?: string } & Partial<Loaded>) | null
        if (cancelled) return
        if (!res.ok || !json || json.ok === false || !json.pages) setError(json?.error || t('websiteKit.loadFailed'))
        else {
          setData({ title: json.title ?? item.title, style: json.style ?? '', pages: json.pages, schemes: json.schemes ?? [] })
          setScheme(json.style ?? '')
        }
      })
      .catch((): void => {
        if (!cancelled) setError(t('websiteKit.loadFailed'))
      })
    return () => {
      cancelled = true
    }
  }, [item.libraryId, item.slug, item.title, t])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  const chosen = data?.schemes.find((s) => s.id === scheme)
  const thumbs = useMemo(() => {
    if (!data) return []
    const c = chosen?.colors
    const palette = c ? { bg: c.bg, surface: c.surface, ink: c.text, muted: c.border, accent: c.primary, line: c.border } : {}
    return data.pages.map((page) => renderTemplateThumbnail(page.tree as SectionNode[], palette))
  }, [data, chosen])

  const build = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/template-libraries/install-website', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ library: item.libraryId, item: item.slug, scheme, applyColours: applyColours && Boolean(chosen) }),
      })
      const json = (await res.json().catch((): null => null)) as ({ ok?: boolean; error?: string } & Partial<Built>) | null
      if (!res.ok || !json || json.ok === false || !json.pages) {
        setError(json?.error || t('websiteKit.buildFailed'))
        return
      }
      setBuilt({ pages: json.pages, templates: json.templates ?? [], coloursApplied: json.coloursApplied === true })
    } catch {
      setError(t('websiteKit.buildFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="presentation" onClick={() => !busy && onClose()} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'grid', placeItems: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="website-kit-title" onClick={(e) => e.stopPropagation()} style={{ background: 'var(--theme-bg, #fff)', color: 'var(--theme-text, #111)', borderRadius: 10, width: 'min(960px, 100%)', maxHeight: '92vh', overflow: 'auto', padding: 20, display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 id="website-kit-title" style={{ margin: 0, fontSize: 20 }}>{item.title}</h2>
          <button type="button" className="btn btn--style-secondary btn--size-small" onClick={onClose} disabled={busy}>{t('common.close')}</button>
        </div>

        {error ? <p role="alert" style={{ margin: 0 }}>{error}</p> : null}
        {!data && !error ? <p role="status" style={{ margin: 0 }}>{t('websiteKit.loading')}</p> : null}

        {built ? (
          <div role="status" style={{ display: 'grid', gap: 8 }}>
            <strong>{t('websiteKit.done')}</strong>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {built.pages.map((p) => (
                <li key={p.id}>
                  <a href={href(`/visual-editor/collection/pages/${p.id}`)}>{p.title}</a>
                </li>
              ))}
              {built.templates.map((p) => (
                <li key={`tpl-${p.id}`}>
                  <a href={href(`/visual-editor/collection/site-templates/${p.id}`)}>{p.title}</a>
                </li>
              ))}
            </ul>
            {built.coloursApplied ? <span>{t('websiteKit.coloursApplied')}</span> : null}
          </div>
        ) : data ? (
          <>
            <p style={{ margin: 0, fontSize: 14 }}>{t('websiteKit.intro', { n: data.pages.length })}</p>
            <ul aria-label={t('websiteKit.pages')} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
              {data.pages.map((page, i) => (
                <li key={page.slug} style={{ border: '1px solid var(--theme-elevation-150, #ccc)', borderRadius: 6, padding: 8, display: 'grid', gap: 6 }}>
                  <img src={thumbs[i]} alt="" style={{ width: '100%', aspectRatio: '4 / 3', borderRadius: 'var(--style-radius-m, 8px)' }} />
                  <strong style={{ fontSize: 13 }}>{page.title}</strong>
                  <span style={{ fontSize: 12, opacity: 0.7 }}>{page.path}</span>
                </li>
              ))}
            </ul>

            {data.schemes.length > 0 ? (
              <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                <legend style={{ fontWeight: 600, marginBottom: 6 }}>{t('websiteKit.scheme')}</legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {data.schemes.map((s) => {
                    const on = s.id === scheme
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setScheme(s.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 8, cursor: 'pointer', background: 'var(--theme-bg, #fff)', color: 'inherit', border: on ? '3px solid #22c55e' : '1px solid var(--theme-elevation-250, #bbb)', fontWeight: on ? 700 : 400 }}
                      >
                        <span aria-hidden="true" style={{ display: 'inline-flex' }}>
                          {[s.colors.bg, s.colors.primary, s.colors.secondary, s.colors.accent].map((c, i) => (
                            <span key={i} style={{ width: 16, height: 16, borderRadius: '50%', background: c, border: '1px solid rgba(0,0,0,0.25)', marginLeft: i ? -4 : 0 }} />
                          ))}
                        </span>
                        {s.label}
                        {on ? <span aria-hidden="true">{'\u2713'}</span> : null}
                      </button>
                    )
                  })}
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                  <input type="checkbox" checked={applyColours} onChange={(e) => setApplyColours(e.target.checked)} />
                  {t('websiteKit.applyColours')}
                </label>
              </fieldset>
            ) : null}

            <p style={{ margin: 0, fontSize: 13, opacity: 0.8 }}>{t('websiteKit.note')}</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn--style-secondary btn--size-small" onClick={onClose} disabled={busy}>{t('common.cancel')}</button>
              <button type="button" className="btn btn--style-primary btn--size-small" onClick={() => void build()} disabled={busy}>
                {busy ? t('websiteKit.building') : t('websiteKit.build')}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}

export default WebsiteKitDialog
