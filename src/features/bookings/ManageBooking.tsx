'use client'

import { useEffect, useState } from 'react'

import { useStoreLocale, useStoreText } from '@/features/uiStrings/StoreTextsContext'
import type { UiStringKey } from '@/features/uiStrings/keys'

type View = { number: string; status: string; start: string; timeZone: string; typeTitle: string; customerName: string; cancellable: boolean; canReschedule?: boolean; typeSlug?: string; balanceCents?: number; currency?: string; note?: string }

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

  const [slots, setSlots] = useState<{ date: string; slots: { start: string; local: string }[] }[] | null>(null)
  const openReschedule = async (): Promise<void> => {
    setError('')
    const res = await fetch(`/api/booking-slots?type=${encodeURIComponent(view?.typeSlug ?? '')}&days=21`)
    const body = (await res.json().catch(() => ({}))) as { days?: { date: string; slots: { start: string; local: string }[] }[] }
    if (res.ok) setSlots((body.days ?? []).filter((d) => d.slots.length > 0))
    else setError(t('store.appointments.failed'))
  }
  const reschedule = async (start: string): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/booking-manage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, action: 'reschedule', start }) })
      const body = (await res.json().catch(() => ({}))) as View & { error?: string }
      if (res.ok) {
        setView(body)
        setSlots(null)
      } else {
        setError(body.error ?? t('store.appointments.failed'))
        if (res.status === 409) await openReschedule()
      }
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
        {view.canReschedule && !slots ? <button type="button" className="btn" disabled={busy} onClick={() => void openReschedule()}>{t('store.manage.reschedule')}</button> : null}
        {slots ? (
          <div className="stack">
            <strong>{t('store.manage.pickNewTime')}</strong>
            {slots.length === 0 ? <p>{t('store.manage.noTimes')}</p> : slots.map((d) => (
              <div key={d.date} className="cluster" role="group" aria-label={d.date}>
                <span>{new Intl.DateTimeFormat(!locale || locale.toLowerCase().startsWith('en') ? 'en-AU' : locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T00:00:00Z`))}</span>
                {d.slots.map((s) => <button key={s.start} type="button" className="btn" disabled={busy} onClick={() => void reschedule(s.start)}>{s.local}</button>)}
              </div>
            ))}
            <button type="button" className="btn" onClick={() => setSlots(null)}>{t('store.manage.keepTime')}</button>
          </div>
        ) : null}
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
