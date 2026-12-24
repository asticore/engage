'use client'

import React, { useEffect, useRef, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { uploadFile } from '@/features/media/admin/uploadClient'

import type { Logo } from '../sanitize'

/**
 * Extra logos for the site (a dark-background logo, a footer logo, a small icon). The main logo stays in Settings >
 * General. Each logo here can be chosen in the Site logo element on any page. Administrators only.
 */
export const LogosPanel: React.FC = () => {
  const [logos, setLogos] = useState<Logo[] | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const t = useAdminT()

  useEffect(() => {
    void fetch('/api/site-logos', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { logos?: Logo[] }) => setLogos(d.logos ?? []))
      .catch(() => setLogos([]))
  }, [])

  if (!logos) return null

  const save = async (next: Logo[]) => {
    setState('busy')
    setMessage('')
    try {
      const res = await fetch('/api/site-logos', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ logos: next }) })
      const data = (await res.json().catch((): null => null)) as { logos?: Logo[]; error?: string } | null
      if (!res.ok || !data?.logos) throw new Error(data?.error || t('logos.x.couldNotSave'))
      setLogos(data.logos)
      setState('saved')
    } catch (error) {
      setState('error')
      setMessage((error as Error).message)
    }
  }

  const add = async (file: File) => {
    setState('busy')
    setMessage('')
    const outcome = await uploadFile(file, { alt: file.name.replace(/\.[^.]+$/, '') })
    if (outcome.ok !== true) {
      setState('error')
      setMessage((outcome as { error: string }).error)
      return
    }
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Logo'
    await save([...logos, { id: '', name, url: outcome.doc.url }])
  }

  return (
    <section className="logos-panel" aria-label={t('logos.x.logos')}>
      <h3>{t('logos.x.logos')}</h3>
      <p>{t('logos.x.intro')}</p>
      <ul className="logos-panel__list">
        {logos.map((logo) => (
          <li key={logo.id} className="logos-panel__row">
            <img src={logo.url} alt="" />
            <input
              aria-label={t('logos.x.logoName')}
              value={logo.name}
              onChange={(e) => setLogos(logos.map((l) => (l.id === logo.id ? { ...l, name: e.target.value } : l)))}
              onBlur={() => void save(logos)}
            />
            <button type="button" onClick={() => void save(logos.filter((l) => l.id !== logo.id))}>{t('common.remove')}</button>
          </li>
        ))}
      </ul>
      <div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void add(f) }} />
        <button type="button" className="ts-btn" disabled={state === 'busy'} onClick={() => input.current?.click()}>
          {state === 'busy' ? t('bulk.working') : t('logos.x.addLogo')}
        </button>
        <span role="status" style={{ marginLeft: 8 }}>{state === 'saved' ? t('ve.lit.sm_saved') : message}</span>
      </div>
    </section>
  )
}
