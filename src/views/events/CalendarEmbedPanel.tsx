'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { calendarEmbedOrigins } from '@/features/forms/embedFrame'

/**
 * "Embed on another site" for the Events screen: the iframe snippet for /embed/calendar and the box of websites
 * that may frame it (Site Settings, Calendar). Only listed sites can frame the page; an empty list frames nowhere.
 */
export function CalendarEmbedPanel({ initialOrigins }: { initialOrigins: string }) {
  const t = useAdminT()
  const router = useRouter()
  const [origins, setOrigins] = useState(initialOrigins)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const snippet = `<iframe src="${origin}/embed/calendar" title="Events calendar" width="100%" height="720" style="border:0" loading="lazy"></iframe>`

  const save = async () => {
    setStatus('saving')
    try {
      const cleaned = calendarEmbedOrigins(origins).join('\n')
      const response = await fetch('/api/globals/site-settings', {
        body: JSON.stringify({ calendar: { embedOrigins: cleaned } }),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })
      if (!response.ok) throw new Error('save failed')
      setOrigins(cleaned)
      setStatus('saved')
      router.refresh()
    } catch {
      setStatus('error')
    }
  }

  return (
    <details className="rounded-[4px] border border-[var(--theme-elevation-200)] px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.5)]">
      <summary className="cursor-pointer font-medium">{t('calendar.embed.title')}</summary>
      <div className="flex flex-col gap-[calc(var(--base)*0.6)] pt-[calc(var(--base)*0.6)]">
        <label className="flex flex-col gap-1">
          {t('calendar.embed.snippet')}
          <textarea readOnly rows={3} value={snippet} onFocus={(e) => e.currentTarget.select()} className="w-full font-mono text-[calc(var(--base)*0.75)]" />
        </label>
        <label className="flex flex-col gap-1">
          {t('calendar.embed.origins')}
          <textarea rows={3} value={origins} onChange={(e) => { setOrigins(e.target.value); setStatus('idle') }} placeholder="https://example.com" className="w-full font-mono text-[calc(var(--base)*0.75)]" />
        </label>
        <p className="text-[calc(var(--base)*0.75)] opacity-70">{t('calendar.embed.note')}</p>
        <div className="flex items-center gap-[var(--base)]">
          <button type="button" className="btn" disabled={status === 'saving'} onClick={() => void save()}>{t('calendar.embed.save')}</button>
          {status === 'saved' ? <span role="status">{t('calendar.embed.saved')}</span> : null}
          {status === 'error' ? <span role="alert">{t('calendar.embed.error')}</span> : null}
        </div>
      </div>
    </details>
  )
}
