'use client'

import { useCallback, useEffect, useState } from 'react'

import { useAdminT, useAdminUi } from '@/admin/i18n/AdminUiProvider'

type Override = { id: number; date: string; kind: 'open' | 'closed'; start: string | null; end: string | null; note: string }
type Resource = { id: number; feedKey?: string; staffEmail?: string; isPublic?: boolean; title: string; timeZone: string; active: boolean; hours: string; overrides: Override[] }
type BType = { id: number; title: string; slug: string; description: string; resourceId: number | null; locationText: string; active: boolean; durationMinutes: number; stepMinutes: number; bufferBeforeMinutes: number; bufferAfterMinutes: number; minNoticeMinutes: number; maxAdvanceDays: number; capacity: number; priceCents: number; refundHours: number; depositPercent: number; holdMinutes: number; questions: string; privateDetails: boolean }
type Booking = { id: number; number: string; typeId: number; status: string; startAt: string; timeZone: string; customerName: string; customerEmail: string; customerPhone: string; notes: string; amountCents: number; paymentIntentId: string | null; refundedCents: number; paidCents: number }

const blankType = { id: 0, title: '', slug: '', description: '', resourceId: null as number | null, locationText: '', active: true, durationMinutes: 30, stepMinutes: 30, bufferBeforeMinutes: 0, bufferAfterMinutes: 0, minNoticeMinutes: 60, maxAdvanceDays: 60, capacity: 1, priceCents: 0, refundHours: 24, depositPercent: 0, holdMinutes: 30, questions: '', privateDetails: false }

/** Booking types, the people or places that are booked with their weekly hours, and the bookings made. */
export function BookingsAdminPanel() {
  const t = useAdminT()
  const { locale } = useAdminUi()
  const [data, setData] = useState<{ resources: Resource[]; types: BType[]; bookings: Booking[]; staffMode?: boolean } | null>(null)
  const [message, setMessage] = useState('')
  const [type, setType] = useState(blankType)
  const [resourceName, setResourceName] = useState('')
  const [resourceZone, setResourceZone] = useState('Australia/Sydney')
  const [hours, setHours] = useState<Record<number, string>>({})
  const [override, setOverride] = useState({ resourceId: 0, date: '', kind: 'closed', start: '', end: '', note: '' })
  const [filter, setFilter] = useState('')
  const [staffEmails, setStaffEmails] = useState<Record<number, string>>({})
  const [publics, setPublics] = useState<Record<number, boolean>>({})
  const [refundAmount, setRefundAmount] = useState<Record<number, string>>({})

  const load = useCallback(async (): Promise<void> => {
    const res = await fetch(`/api/admin-bookings${filter ? `?status=${filter}` : ''}`)
    const body = (await res.json().catch(() => ({}))) as { resources?: Resource[]; types?: BType[]; bookings?: Booking[]; staffMode?: boolean; error?: string }
    if (!res.ok) {
      setMessage(body.error ?? t('bookings.admin.loadFailed'))
      return
    }
    setData({ resources: body.resources ?? [], types: body.types ?? [], bookings: body.bookings ?? [], staffMode: body.staffMode })
    setStaffEmails(Object.fromEntries((body.resources ?? []).map((r) => [r.id, r.staffEmail ?? ''])))
    setPublics(Object.fromEntries((body.resources ?? []).map((r) => [r.id, r.isPublic === true])))
    setHours(Object.fromEntries((body.resources ?? []).map((r) => [r.id, r.hours])))
  }, [filter])
  useEffect(() => {
    void load()
  }, [load])

  const post = async (payload: Record<string, unknown>, okText = ''): Promise<boolean> => {
    setMessage('')
    const res = await fetch('/api/admin-bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      setMessage(body.error ?? t('bookings.admin.failed'))
      return false
    }
    if (okText) setMessage(okText)
    await load()
    return true
  }

  if (!data) return message ? <p role="alert" className="badge">{message}</p> : <p>{t('bookings.admin.loading')}</p>
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const num = (key: keyof typeof blankType, label: string) => (
    <label className="field">{label}<input className="input" type="number" min={0} value={type[key] as number} onChange={(e) => setType({ ...type, [key]: Number(e.target.value) })} /></label>
  )

  return (
    <div className="stack">
      {message ? <p role="alert" className="badge">{message}</p> : null}

      {data.staffMode ? <p className="text-muted">{t('bookings.admin.staffNote')}</p> : (
        <>
      <h2>{t('bookings.admin.peopleTitle')}</h2>
      <p className="text-muted">{t('bookings.admin.peopleHelp')}</p>
      {data.resources.map((r) => (
        <div key={r.id} className="card">
          <div className="card-body stack">
            <strong>{r.title}{r.active ? '' : t('bookings.admin.off')} <span className="text-muted">{r.timeZone}</span></strong>
            <label className="field">{t('bookings.admin.weeklyHours')}
              <textarea className="input" rows={4} value={hours[r.id] ?? ''} onChange={(e) => setHours({ ...hours, [r.id]: e.target.value })} />
            </label>
            {r.feedKey ? (
              <label className="field">{t('bookings.admin.feed')}
                <input className="input" readOnly value={`${typeof window === 'undefined' ? '' : window.location.origin}/api/booking-feed?resource=${r.id}&key=${r.feedKey}`} onFocus={(e) => e.currentTarget.select()} />
              </label>
            ) : null}
            <label className="field">{t('bookings.admin.staffEmail')}
              <input className="input" type="email" value={staffEmails[r.id] ?? ''} onChange={(e) => setStaffEmails({ ...staffEmails, [r.id]: e.target.value })} />
            </label>
            <label className="field"><span><input type="checkbox" checked={publics[r.id] ?? false} onChange={(e) => setPublics({ ...publics, [r.id]: e.target.checked })} /> {t('bookings.admin.publicOnCalendar')}</span></label>
            <div className="cluster">
              <button type="button" className="btn" onClick={() => void post({ action: 'saveResource', id: r.id, title: r.title, timeZone: r.timeZone, active: r.active, staffEmail: staffEmails[r.id] ?? '', isPublic: publics[r.id] ?? false }, t('bookings.admin.staffSaved'))}>{t('bookings.admin.saveStaff')}</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'setHours', id: r.id, hours: hours[r.id] ?? '' }, t('bookings.admin.hoursSaved'))}>{t('bookings.admin.saveHours')}</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'saveResource', id: r.id, title: r.title, timeZone: r.timeZone, active: !r.active })}>{r.active ? t('bookings.admin.turnOff') : t('bookings.admin.turnOn')}</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'deleteResource', id: r.id })}>{t('bookings.admin.delete')}</button>
            </div>
            {r.overrides.map((o) => (
              <p key={o.id} className="text-muted">{o.date}: {o.kind === 'closed' ? t('bookings.admin.closed') : t('bookings.admin.open')}{o.start ? ` ${o.start}-${o.end}` : ''}{o.note ? ` (${o.note})` : ''} <button type="button" className="btn" onClick={() => void post({ action: 'deleteOverride', id: o.id })}>{t('bookings.admin.remove')}</button></p>
            ))}
          </div>
        </div>
      ))}
      <div className="cluster">
        <label className="field">{t('bookings.admin.name')}<input className="input" value={resourceName} onChange={(e) => setResourceName(e.target.value)} /></label>
        <label className="field">{t('bookings.admin.timeZone')}<input className="input" value={resourceZone} onChange={(e) => setResourceZone(e.target.value)} /></label>
        <button type="button" className="btn" onClick={() => void post({ action: 'saveResource', title: resourceName, timeZone: resourceZone }).then((ok) => { if (ok) setResourceName('') })}>{t('bookings.admin.addResource')}</button>
      </div>
      <div className="cluster">
        <label className="field">{t('bookings.admin.changeDayFor')}
          <select className="input" value={override.resourceId} onChange={(e) => setOverride({ ...override, resourceId: Number(e.target.value) })}>
            <option value={0}>{t('bookings.admin.pick')}</option>
            {data.resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </label>
        <label className="field">{t('bookings.admin.date')}<input className="input" type="date" value={override.date} onChange={(e) => setOverride({ ...override, date: e.target.value })} /></label>
        <label className="field">
          <select className="input" value={override.kind} onChange={(e) => setOverride({ ...override, kind: e.target.value })}>
            <option value="closed">{t('bookings.admin.closedOption')}</option>
            <option value="open">{t('bookings.admin.openOption')}</option>
          </select>
        </label>
        <label className="field">{t('bookings.admin.from')}<input className="input" placeholder="12:00" value={override.start} onChange={(e) => setOverride({ ...override, start: e.target.value })} /></label>
        <label className="field">{t('bookings.admin.to')}<input className="input" placeholder="13:00" value={override.end} onChange={(e) => setOverride({ ...override, end: e.target.value })} /></label>
        <label className="field">{t('bookings.admin.note')}<input className="input" value={override.note} onChange={(e) => setOverride({ ...override, note: e.target.value })} /></label>
        <button type="button" className="btn" onClick={() => void post({ action: 'addOverride', ...override })}>{t('bookings.admin.add')}</button>
      </div>

      <h2>{t('bookings.admin.typesTitle')}</h2>
      {data.types.map((ty) => (
        <div key={ty.id} className="card">
          <div className="card-body stack">
            <strong>{ty.title}{ty.active ? '' : t('bookings.admin.off')}</strong>
            <p className="text-muted">{t('bookings.admin.typeLine', { minutes: ty.durationMinutes })} <a href={`${origin}/book/${ty.slug}`}>{origin}/book/{ty.slug}</a></p>
            <div className="cluster">
              <button type="button" className="btn" onClick={() => setType({ ...ty })}>{t('bookings.admin.edit')}</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'deleteType', id: ty.id })}>{t('bookings.admin.delete')}</button>
            </div>
          </div>
        </div>
      ))}
      <div className="card">
        <div className="card-body stack">
          <strong>{type.id ? t('bookings.admin.editType') : t('bookings.admin.addType')}</strong>
          <div className="cluster">
            <label className="field">{t('bookings.admin.name')}<input className="input" value={type.title} onChange={(e) => setType({ ...type, title: e.target.value })} /></label>
            <label className="field">{t('bookings.admin.pageAddress')}<input className="input" value={type.slug} onChange={(e) => setType({ ...type, slug: e.target.value })} /></label>
            <label className="field">{t('bookings.admin.bookedWith')}
              <select className="input" value={type.resourceId ?? 0} onChange={(e) => setType({ ...type, resourceId: Number(e.target.value) || null })}>
                <option value={0}>{t('bookings.admin.pick')}</option>
                {data.resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
            </label>
          </div>
          <label className="field">{t('bookings.admin.description')}<textarea className="input" rows={2} value={type.description} onChange={(e) => setType({ ...type, description: e.target.value })} /></label>
          <label className="field">{t('bookings.admin.questions')}
            <textarea className="input" rows={3} value={type.questions} onChange={(e) => setType({ ...type, questions: e.target.value })} />
          </label>
          <label className="field"><span><input type="checkbox" checked={type.privateDetails} onChange={(e) => setType({ ...type, privateDetails: e.target.checked })} /> {t('bookings.admin.private')}</span></label>
          <label className="field">{t('bookings.admin.where')}<input className="input" value={type.locationText} onChange={(e) => setType({ ...type, locationText: e.target.value })} /></label>
          <div className="cluster">
            {num('durationMinutes', t('bookings.admin.length'))}
            {num('stepMinutes', t('bookings.admin.step'))}
            {num('bufferBeforeMinutes', t('bookings.admin.gapBefore'))}
            {num('bufferAfterMinutes', t('bookings.admin.gapAfter'))}
            {num('minNoticeMinutes', t('bookings.admin.notice'))}
            {num('maxAdvanceDays', t('bookings.admin.advance'))}
            {num('capacity', t('bookings.admin.capacity'))}
            {num('priceCents', t('bookings.admin.price'))}
            {num('depositPercent', t('bookings.admin.deposit'))}
            {num('holdMinutes', t('bookings.admin.hold'))}
            {num('refundHours', t('bookings.admin.refund'))}
          </div>
          <label className="field"><span><input type="checkbox" checked={type.active} onChange={(e) => setType({ ...type, active: e.target.checked })} /> {t('bookings.admin.taking')}</span></label>
          <div className="cluster">
            <button type="button" className="btn" onClick={() => void post({ action: 'saveType', ...type, id: type.id || undefined }, t('bookings.admin.saved')).then((ok) => { if (ok) setType(blankType) })}>{type.id ? t('bookings.admin.saveChanges') : t('bookings.admin.addBookingType')}</button>
            {type.id ? <button type="button" className="btn" onClick={() => setType(blankType)}>{t('bookings.admin.cancel')}</button> : null}
          </div>
        </div>
      </div>

        </>
      )}
      <h2>{t('bookings.admin.bookingsTitle')}</h2>
      <label className="field">{t('bookings.admin.show')}
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">{t('bookings.admin.all')}</option>
          <option value="pending_payment">{t('bookings.admin.statusPending')}</option>
          <option value="confirmed">{t('bookings.admin.statusConfirmed')}</option>
          <option value="completed">{t('bookings.admin.statusCompleted')}</option>
          <option value="no_show">{t('bookings.admin.statusNoShow')}</option>
          <option value="cancelled">{t('bookings.admin.statusCancelled')}</option>
        </select>
      </label>
      {data.bookings.length === 0 ? <p className="text-muted">{t('bookings.admin.none')}</p> : (
        <table className="table">
          <thead><tr><th>{t('bookings.admin.colWhen')}</th><th>{t('bookings.admin.colType')}</th><th>{t('bookings.admin.colCustomer')}</th><th>{t('bookings.admin.colStatus')}</th><th /></tr></thead>
          <tbody>
            {data.bookings.map((b) => (
              <tr key={b.id}>
                <td>{new Intl.DateTimeFormat(locale || 'en-AU', { dateStyle: 'medium', timeStyle: 'short', timeZone: b.timeZone }).format(new Date(b.startAt))}</td>
                <td>{data.types.find((ty) => ty.id === b.typeId)?.title ?? ''}</td>
                <td>{b.customerName}<br />{b.customerEmail}{b.customerPhone ? ` ${b.customerPhone}` : ''}{b.notes ? <><br />{b.notes}</> : null}</td>
                <td>
                  {t(`bookings.admin.${({ pending_payment: 'statusPending', confirmed: 'statusConfirmed', completed: 'statusCompleted', no_show: 'statusNoShow', cancelled: 'statusCancelled' } as Record<string, string>)[b.status] ?? 'statusConfirmed'}` as never)}
                  {b.paymentIntentId && b.amountCents > 0 ? <><br /><span className="text-muted">{b.paidCents > 0 && b.paidCents < b.amountCents ? t('bookings.admin.paidOf', { amount: ((b.paidCents) / 100).toFixed(2), total: (b.amountCents / 100).toFixed(2) }) : t('bookings.admin.paid', { amount: ((b.paidCents > 0 ? b.paidCents : b.amountCents) / 100).toFixed(2) })}{b.refundedCents > 0 ? t('bookings.admin.refundedPart', { amount: (b.refundedCents / 100).toFixed(2) }) : ''}</span></> : null}
                </td>
                <td>
                  {b.paymentIntentId && (b.paidCents > 0 ? b.paidCents : b.amountCents) > b.refundedCents ? (
                    <div className="cluster">
                      <input className="input" inputMode="decimal" aria-label={t('bookings.admin.refundAmount')} placeholder={t('bookings.admin.refundLeft', { amount: (((b.paidCents > 0 ? b.paidCents : b.amountCents) - b.refundedCents) / 100).toFixed(2) })} value={refundAmount[b.id] ?? ''} onChange={(e) => setRefundAmount({ ...refundAmount, [b.id]: e.target.value })} />
                      <button type="button" className="btn" onClick={() => void post({ action: 'refund', id: b.id, amount: refundAmount[b.id] ?? '' }, t('bookings.admin.refundSent'))}>{t('bookings.admin.refund')}</button>
                    </div>
                  ) : null}
                  {b.status === 'confirmed' ? (
                    <div className="cluster">
                      <button type="button" className="btn" onClick={() => void post({ action: 'setStatus', id: b.id, status: 'completed' })}>{t('bookings.admin.statusCompleted')}</button>
                      <button type="button" className="btn" onClick={() => void post({ action: 'setStatus', id: b.id, status: 'no_show' })}>{t('bookings.admin.statusNoShow')}</button>
                      <button type="button" className="btn" onClick={() => void post({ action: 'setStatus', id: b.id, status: 'cancelled' })}>{t('bookings.admin.cancel')}</button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
