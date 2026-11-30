'use client'

import { useEffect, useState } from 'react'

import { useStoreLocale, useStoreText } from '@/features/uiStrings/StoreTextsContext'
import type { UiStringKey } from '@/features/uiStrings/keys'

type View = { number: string; status: string; start: string; timeZone: string; typeTitle: string; customerName: string; cancellable: boolean; balanceCents?: number; currency?: string; note?: string }

/** The page behind the private link in the confirmation email: see the booking and cancel it. */
export function ManageBooking({ token }: { token: string }) {
  const t = useStoreText()
  const locale = useStoreLocale()
  const [view, setView] = useState<View | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/booking-manage?token=${encodeURIComponent(token)}`)
      const body = (await res.json().catch(() => ({}))) as View & { error?: string }
      if (res.ok) setView(body)
      else setError(res.status === 404 ? t('store.manage.notFound') : (body.error ?? t('store.manage.loadFailed')))
    })()
  }, [token])

  const cancel = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/booking-manage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, action: 'cancel' }) })
      const body = (await res.json().catch(() => ({}))) as View & { error?: string }
      if (res.ok) setView(body)
      else setError(body.error ?? t('store.appointments.failed'))
    } finally {
      setBusy(false)
    }
  }

  const payBalance = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/booking-manage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, action: 'payBalance' }) })
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (res.ok && body.url) window.location.assign(body.url)
      else setError(body.error ?? t('store.appointments.failed'))
    } finally {
      setBusy(false)
    }
  }

  if (!view) return error ? <p role="alert" className="badge">{error}</p> : <p>{t('store.manage.loading')}</p>
  const when = new Intl.DateTimeFormat(!locale || locale.toLowerCase().startsWith('en') ? 'en-AU' : locale, { dateStyle: 'full', timeStyle: 'short', timeZone: view.timeZone }).format(new Date(view.start))
  return (
    <div className="card">
      <div className="card-body stack">
        <strong>{view.typeTitle}</strong>
        <p>{when} ({view.timeZone.replace(/_/g, ' ')})</p>
        <p className="text-muted">{t('store.manage.summary', { number: view.number, name: view.customerName, status: t(`store.booking.status.${view.status}` as UiStringKey) })}</p>
        {view.status === 'confirmed' ? <a className="btn" href={`/api/booking-ics?token=${token}`}>{t('store.manage.addToCalendar')}</a> : null}
        {view.cancellable ? <button type="button" className="btn" disabled={busy} onClick={() => void cancel()}>{t('store.manage.cancel')}</button> : null}
        {view.status === 'pending_payment' ? <p className="text-muted">{t('store.manage.awaitingPayment')}</p> : null}
        {view.balanceCents ? (
          <>
            <p>{t('store.manage.balanceDue', { amount: new Intl.NumberFormat(!locale || locale.toLowerCase().startsWith('en') ? 'en-AU' : locale, { style: 'currency', currency: view.currency || 'AUD' }).format(view.balanceCents / 100) })}</p>
            <button type="button" className="btn" disabled={busy} onClick={() => void payBalance()}>{t('store.manage.payBalance')}</button>
          </>
        ) : null}
        {view.note ? <p>{view.note}</p> : null}
        {error ? <p role="alert" className="badge">{error}</p> : null}
      </div>
    </div>
  )
}
