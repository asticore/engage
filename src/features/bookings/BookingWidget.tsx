'use client'

import { useEffect, useState } from 'react'

import { useStoreLocale, useStoreText } from '@/features/uiStrings/StoreTextsContext'

type Day = { date: string; slots: { start: string; local: string }[] }
type Data = { type: { title: string; description: string; durationMinutes: number; locationText: string; questions?: { label: string; required: boolean }[] }; timeZone: string; days: Day[] }

const dayLabel = (date: string, locale?: string | null): string => new Intl.DateTimeFormat(!locale || locale.toLowerCase().startsWith('en') ? 'en-AU' : locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

/** Pick a day, pick a time, give your details. The times come from the server and are checked again when you book. */
export function BookingWidget({ slug }: { slug: string }) {
  const t = useStoreText()
  const locale = useStoreLocale()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [date, setDate] = useState('')
  const [start, setStart] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', notes: '' })
  const [answers, setAnswers] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ number: string; manageUrl: string } | null>(null)

  const load = async (): Promise<void> => {
    const res = await fetch(`/api/booking-slots?type=${encodeURIComponent(slug)}&days=21`)
    const body = (await res.json().catch(() => ({}))) as Data & { error?: string }
    if (!res.ok) {
      setError(body.error ?? t('store.booking.loadFailed'))
      return
    }
    setData(body)
    setDate((current) => current || body.days.find((d) => d.slots.length > 0)?.date || body.days[0]?.date || '')
  }
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const book = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/booking-create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: slug, start, ...form, answers }) })
      const body = (await res.json().catch(() => ({}))) as { error?: string; number?: string; manageUrl?: string; payUrl?: string }
      if (!res.ok) {
        setError(body.error ?? t('store.appointments.failed'))
        if (res.status === 409) {
          setStart('')
          await load()
        }
        return
      }
      if (body.payUrl) {
        window.location.href = body.payUrl
        return
      }
      setDone({ number: body.number ?? '', manageUrl: body.manageUrl ?? '' })
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="card">
        <div className="card-body stack">
          <strong>{t('store.booking.booked', { number: done.number })}</strong>
          <p>{t('store.booking.emailed')}</p>
          {done.manageUrl ? <a className="btn" href={done.manageUrl}>{t('store.booking.manage')}</a> : null}
        </div>
      </div>
    )
  }
  if (!data) return error ? <p role="alert" className="badge">{error}</p> : <p>{t('store.manage.loading')}</p>

  const day = data.days.find((d) => d.date === date)
  const zoneNote = t('store.booking.zone', { zone: data.timeZone.replace(/_/g, ' ') })
  return (
    <div className="stack">
      <div>
        <h2>{data.type.title}</h2>
        <p className="text-muted">{t('store.booking.duration', { minutes: data.type.durationMinutes })}{data.type.locationText ? `, ${data.type.locationText}` : ''}. {zoneNote}</p>
        {data.type.description ? <p>{data.type.description}</p> : null}
      </div>
      <div className="cluster" role="group" aria-label={t('store.booking.chooseDay')}>
        {data.days.filter((d) => d.slots.length > 0).map((d) => (
          <button key={d.date} type="button" className="btn" aria-pressed={d.date === date} onClick={() => { setDate(d.date); setStart('') }}>{dayLabel(d.date, locale)}</button>
        ))}
        {data.days.every((d) => d.slots.length === 0) ? <p>{t('store.manage.noTimes')}</p> : null}
      </div>
      {day && day.slots.length > 0 ? (
        <div className="cluster" role="group" aria-label={t('store.booking.chooseTime')}>
          {day.slots.map((s) => <button key={s.start} type="button" className="btn" aria-pressed={s.start === start} onClick={() => setStart(s.start)}>{s.local}</button>)}
        </div>
      ) : null}
      {start ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void book() }}>
          <label className="field">{t('store.quote.name')}<input className="input" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field">{t('store.quote.email')}<input className="input" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label className="field">{t('store.quote.phone')}<input className="input" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          {(data.type.questions ?? []).map((q, i) => (
            <label key={i} className="field">{q.label}{q.required ? '' : t('store.booking.optionalSuffix')}<input className="input" required={q.required} value={answers[i] ?? ''} onChange={(e) => setAnswers((cur) => { const next = [...cur]; next[i] = e.target.value; return next })} /></label>
          ))}
          <label className="field">{t('store.booking.notes')}<textarea className="input" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <button type="submit" className="btn" disabled={busy}>{busy ? t('store.booking.confirming') : t('store.booking.confirm')}</button>
        </form>
      ) : null}
      {error ? <p role="alert" className="badge">{error}</p> : null}
    </div>
  )
}
