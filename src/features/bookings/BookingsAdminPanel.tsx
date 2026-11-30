'use client'

import { useCallback, useEffect, useState } from 'react'

type Override = { id: number; date: string; kind: 'open' | 'closed'; start: string | null; end: string | null; note: string }
type Resource = { id: number; feedKey?: string; title: string; timeZone: string; active: boolean; hours: string; overrides: Override[] }
type BType = { id: number; title: string; slug: string; description: string; resourceId: number | null; locationText: string; active: boolean; durationMinutes: number; stepMinutes: number; bufferBeforeMinutes: number; bufferAfterMinutes: number; minNoticeMinutes: number; maxAdvanceDays: number; capacity: number; priceCents: number; refundHours: number; depositPercent: number; holdMinutes: number; questions: string; privateDetails: boolean }
type Booking = { id: number; number: string; typeId: number; status: string; startAt: string; timeZone: string; customerName: string; customerEmail: string; customerPhone: string; notes: string; amountCents: number; paymentIntentId: string | null; refundedCents: number; paidCents: number }

const blankType = { id: 0, title: '', slug: '', description: '', resourceId: null as number | null, locationText: '', active: true, durationMinutes: 30, stepMinutes: 30, bufferBeforeMinutes: 0, bufferAfterMinutes: 0, minNoticeMinutes: 60, maxAdvanceDays: 60, capacity: 1, priceCents: 0, refundHours: 24, depositPercent: 0, holdMinutes: 30, questions: '', privateDetails: false }

/** Booking types, the people or places that are booked with their weekly hours, and the bookings made. */
export function BookingsAdminPanel() {
  const [data, setData] = useState<{ resources: Resource[]; types: BType[]; bookings: Booking[] } | null>(null)
  const [message, setMessage] = useState('')
  const [type, setType] = useState(blankType)
  const [resourceName, setResourceName] = useState('')
  const [resourceZone, setResourceZone] = useState('Australia/Sydney')
  const [hours, setHours] = useState<Record<number, string>>({})
  const [override, setOverride] = useState({ resourceId: 0, date: '', kind: 'closed', start: '', end: '', note: '' })
  const [filter, setFilter] = useState('')
  const [refundAmount, setRefundAmount] = useState<Record<number, string>>({})

  const load = useCallback(async (): Promise<void> => {
    const res = await fetch(`/api/admin-bookings${filter ? `?status=${filter}` : ''}`)
    const body = (await res.json().catch(() => ({}))) as { resources?: Resource[]; types?: BType[]; bookings?: Booking[]; error?: string }
    if (!res.ok) {
      setMessage(body.error ?? 'Could not load bookings.')
      return
    }
    setData({ resources: body.resources ?? [], types: body.types ?? [], bookings: body.bookings ?? [] })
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
      setMessage(body.error ?? 'That did not work.')
      return false
    }
    if (okText) setMessage(okText)
    await load()
    return true
  }

  if (!data) return message ? <p role="alert" className="badge">{message}</p> : <p>Loading…</p>
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const num = (key: keyof typeof blankType, label: string) => (
    <label className="field">{label}<input className="input" type="number" min={0} value={type[key] as number} onChange={(e) => setType({ ...type, [key]: Number(e.target.value) })} /></label>
  )

  return (
    <div className="stack">
      {message ? <p role="alert" className="badge">{message}</p> : null}

      <h2>People and places</h2>
      <p className="text-muted">Who or what is booked. Opening times are in that place&apos;s time zone.</p>
      {data.resources.map((r) => (
        <div key={r.id} className="card">
          <div className="card-body stack">
            <strong>{r.title}{r.active ? '' : ' (off)'} <span className="text-muted">{r.timeZone}</span></strong>
            <label className="field">Weekly hours, one line each, like &quot;mon-fri 09:00-17:00&quot;
              <textarea className="input" rows={4} value={hours[r.id] ?? ''} onChange={(e) => setHours({ ...hours, [r.id]: e.target.value })} />
            </label>
            {r.feedKey ? (
              <label className="field">Calendar feed for staff (subscribe in Google Calendar, Apple Calendar or Outlook; keep it private)
                <input className="input" readOnly value={`${typeof window === 'undefined' ? '' : window.location.origin}/api/booking-feed?resource=${r.id}&key=${r.feedKey}`} onFocus={(e) => e.currentTarget.select()} />
              </label>
            ) : null}
            <div className="cluster">
              <button type="button" className="btn" onClick={() => void post({ action: 'setHours', id: r.id, hours: hours[r.id] ?? '' }, 'Hours saved.')}>Save hours</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'saveResource', id: r.id, title: r.title, timeZone: r.timeZone, active: !r.active })}>{r.active ? 'Turn off' : 'Turn on'}</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'deleteResource', id: r.id })}>Delete</button>
            </div>
            {r.overrides.map((o) => (
              <p key={o.id} className="text-muted">{o.date}: {o.kind === 'closed' ? 'closed' : 'open'}{o.start ? ` ${o.start}-${o.end}` : ''}{o.note ? ` (${o.note})` : ''} <button type="button" className="btn" onClick={() => void post({ action: 'deleteOverride', id: o.id })}>Remove</button></p>
            ))}
          </div>
        </div>
      ))}
      <div className="cluster">
        <label className="field">Name<input className="input" value={resourceName} onChange={(e) => setResourceName(e.target.value)} /></label>
        <label className="field">Time zone<input className="input" value={resourceZone} onChange={(e) => setResourceZone(e.target.value)} /></label>
        <button type="button" className="btn" onClick={() => void post({ action: 'saveResource', title: resourceName, timeZone: resourceZone }).then((ok) => { if (ok) setResourceName('') })}>Add person or place</button>
      </div>
      <div className="cluster">
        <label className="field">Change a day for
          <select className="input" value={override.resourceId} onChange={(e) => setOverride({ ...override, resourceId: Number(e.target.value) })}>
            <option value={0}>Pick…</option>
            {data.resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </label>
        <label className="field">Date<input className="input" type="date" value={override.date} onChange={(e) => setOverride({ ...override, date: e.target.value })} /></label>
        <label className="field">
          <select className="input" value={override.kind} onChange={(e) => setOverride({ ...override, kind: e.target.value })}>
            <option value="closed">Closed (blank times: all day)</option>
            <option value="open">Open extra hours</option>
          </select>
        </label>
        <label className="field">From<input className="input" placeholder="12:00" value={override.start} onChange={(e) => setOverride({ ...override, start: e.target.value })} /></label>
        <label className="field">To<input className="input" placeholder="13:00" value={override.end} onChange={(e) => setOverride({ ...override, end: e.target.value })} /></label>
        <label className="field">Note<input className="input" value={override.note} onChange={(e) => setOverride({ ...override, note: e.target.value })} /></label>
        <button type="button" className="btn" onClick={() => void post({ action: 'addOverride', ...override })}>Add</button>
      </div>

      <h2>Booking types</h2>
      {data.types.map((t) => (
        <div key={t.id} className="card">
          <div className="card-body stack">
            <strong>{t.title}{t.active ? '' : ' (off)'}</strong>
            <p className="text-muted">{t.durationMinutes} minutes. Booking page: <a href={`${origin}/book/${t.slug}`}>{origin}/book/{t.slug}</a></p>
            <div className="cluster">
              <button type="button" className="btn" onClick={() => setType({ ...t })}>Edit</button>
              <button type="button" className="btn" onClick={() => void post({ action: 'deleteType', id: t.id })}>Delete</button>
            </div>
          </div>
        </div>
      ))}
      <div className="card">
        <div className="card-body stack">
          <strong>{type.id ? 'Edit booking type' : 'Add a booking type'}</strong>
          <div className="cluster">
            <label className="field">Name<input className="input" value={type.title} onChange={(e) => setType({ ...type, title: e.target.value })} /></label>
            <label className="field">Page address (blank: from the name)<input className="input" value={type.slug} onChange={(e) => setType({ ...type, slug: e.target.value })} /></label>
            <label className="field">Booked with
              <select className="input" value={type.resourceId ?? 0} onChange={(e) => setType({ ...type, resourceId: Number(e.target.value) || null })}>
                <option value={0}>Pick…</option>
                {data.resources.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
            </label>
          </div>
          <label className="field">Description<textarea className="input" rows={2} value={type.description} onChange={(e) => setType({ ...type, description: e.target.value })} /></label>
          <label className="field">Questions to ask when booking (one per line, start a line with * to require an answer; answers show in the booking notes)
            <textarea className="input" rows={3} value={type.questions} onChange={(e) => setType({ ...type, questions: e.target.value })} />
          </label>
          <label className="field"><span><input type="checkbox" checked={type.privateDetails} onChange={(e) => setType({ ...type, privateDetails: e.target.checked })} /> Keep details private: emails, calendar feeds and webhooks show a plain &quot;Your booking&quot; or &quot;Appointment&quot; instead of the service name</span></label>
          <label className="field">Where (address or &quot;video call&quot;)<input className="input" value={type.locationText} onChange={(e) => setType({ ...type, locationText: e.target.value })} /></label>
          <div className="cluster">
            {num('durationMinutes', 'Length (minutes)')}
            {num('stepMinutes', 'Start times every (minutes)')}
            {num('bufferBeforeMinutes', 'Gap before (minutes)')}
            {num('bufferAfterMinutes', 'Gap after (minutes)')}
            {num('minNoticeMinutes', 'Least notice (minutes)')}
            {num('maxAdvanceDays', 'Book up to (days ahead)')}
            {num('capacity', 'People per time')}
            {num('priceCents', 'Price in cents (0 is free)')}
            {num('depositPercent', 'Deposit taken when booking (percent, 0 is the whole price)')}
            {num('holdMinutes', 'Hold time while paying (minutes, at least 30)')}
            {num('refundHours', 'Full refund if cancelled this many hours before')}
          </div>
          <label className="field"><span><input type="checkbox" checked={type.active} onChange={(e) => setType({ ...type, active: e.target.checked })} /> Taking bookings</span></label>
          <div className="cluster">
            <button type="button" className="btn" onClick={() => void post({ action: 'saveType', ...type, id: type.id || undefined }, 'Saved.').then((ok) => { if (ok) setType(blankType) })}>{type.id ? 'Save changes' : 'Add booking type'}</button>
            {type.id ? <button type="button" className="btn" onClick={() => setType(blankType)}>Cancel</button> : null}
          </div>
        </div>
      </div>

      <h2>Bookings</h2>
      <label className="field">Show
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All</option>
          <option value="pending_payment">Waiting for payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="no_show">No show</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </label>
      {data.bookings.length === 0 ? <p className="text-muted">No bookings yet.</p> : (
        <table className="table">
          <thead><tr><th>When</th><th>Type</th><th>Customer</th><th>Status</th><th /></tr></thead>
          <tbody>
            {data.bookings.map((b) => (
              <tr key={b.id}>
                <td>{new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short', timeZone: b.timeZone }).format(new Date(b.startAt))}</td>
                <td>{data.types.find((t) => t.id === b.typeId)?.title ?? ''}</td>
                <td>{b.customerName}<br />{b.customerEmail}{b.customerPhone ? ` ${b.customerPhone}` : ''}{b.notes ? <><br />{b.notes}</> : null}</td>
                <td>
                  {b.status.replace('_', ' ')}
                  {b.paymentIntentId && b.amountCents > 0 ? <><br /><span className="text-muted">Paid {((b.paidCents > 0 ? b.paidCents : b.amountCents) / 100).toFixed(2)}{b.paidCents > 0 && b.paidCents < b.amountCents ? ` of ${(b.amountCents / 100).toFixed(2)}` : ''}{b.refundedCents > 0 ? `, refunded ${(b.refundedCents / 100).toFixed(2)}` : ''}</span></> : null}
                </td>
                <td>
                  {b.paymentIntentId && (b.paidCents > 0 ? b.paidCents : b.amountCents) > b.refundedCents ? (
                    <div className="cluster">
                      <input className="input" inputMode="decimal" aria-label="Refund amount" placeholder={`All left (${(((b.paidCents > 0 ? b.paidCents : b.amountCents) - b.refundedCents) / 100).toFixed(2)})`} value={refundAmount[b.id] ?? ''} onChange={(e) => setRefundAmount({ ...refundAmount, [b.id]: e.target.value })} />
                      <button type="button" className="btn" onClick={() => void post({ action: 'refund', id: b.id, amount: refundAmount[b.id] ?? '' }, 'Refund sent.')}>Refund</button>
                    </div>
                  ) : null}
                  {b.status === 'confirmed' ? (
                    <div className="cluster">
                      <button type="button" className="btn" onClick={() => void post({ action: 'setStatus', id: b.id, status: 'completed' })}>Completed</button>
                      <button type="button" className="btn" onClick={() => void post({ action: 'setStatus', id: b.id, status: 'no_show' })}>No show</button>
                      <button type="button" className="btn" onClick={() => void post({ action: 'setStatus', id: b.id, status: 'cancelled' })}>Cancel</button>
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
