import { AUSPOST_SHIPPING_BASE, labelCredsFrom } from './auspost-labels'
import { basicAuth, fetchJson } from './http'
import { oauthToken } from './oauth'
import { asList, carrierRefusal, requestId } from './rest-helpers'
import type { CarrierCredentials, TrackingLookup } from './types'

/** What `CarrierAdapter.track` returns. */
export type TrackResult = { status?: string; events: { at?: string; text?: string; location?: string }[] } | null

type Loose = Record<string, unknown>
const obj = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

/** 20270325 + 134500 (UPS) to an ISO time. */
function upsStamp(date: string, time: string): string | undefined {
  if (!/^\d{8}$/.test(date)) return undefined
  const t = /^\d{6}$/.test(time) ? time : '000000'
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}`
}

/** Events newest last, because the poller treats the last one as the latest. */
const byTime = <T extends { at?: string }>(events: T[]): T[] => [...events].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))

/** DHL Express (MyDHL API): GET /shipments/{number}/tracking. */
export async function dhlTrack(creds: CarrierCredentials, shipment: TrackingLookup, base: string): Promise<TrackResult> {
  const url = `${base}/shipments/${encodeURIComponent(shipment.trackingNumber)}/tracking?trackingView=all-checkpoints&levelOfDetail=all`
  const res = await fetchJson<unknown>(url, {
    headers: { Authorization: basicAuth(creds.values.apiKey ?? '', creds.values.apiSecret ?? ''), Accept: 'application/json', 'Message-Reference': requestId(), 'Message-Reference-Date': new Date().toUTCString() },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(carrierRefusal('DHL Express', res.status))
  const first = obj(asList(obj(res.body).shipments)[0])
  const events = asList(first.events as unknown[]).map((raw) => {
    const e = obj(raw)
    const area = obj(asList(e.serviceArea as unknown[])[0])
    const date = str(e.date)
    const time = str(e.time)
    return { at: date ? `${date}${time ? `T${time}` : ''}` : undefined, text: str(e.description) || str(e.typeCode), location: str(area.description) || undefined }
  })
  if (events.length === 0) return null
  return { status: str(first.status) || undefined, events: byTime(events) }
}

/** UPS Tracking API: GET /api/track/v1/details/{number}. */
export async function upsTrack(creds: CarrierCredentials, shipment: TrackingLookup, host: string): Promise<TrackResult> {
  const token = await oauthToken({ carrier: 'UPS', tokenUrl: `${host}/security/v1/oauth/token`, clientId: creds.values.clientId ?? '', clientSecret: creds.values.clientSecret ?? '' })
  const res = await fetchJson<unknown>(`${host}/api/track/v1/details/${encodeURIComponent(shipment.trackingNumber)}?locale=en_US`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', transId: requestId(), transactionSrc: 'engage' },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(carrierRefusal('UPS', res.status))
  const shipmentNode = obj(asList(obj(obj(res.body).trackResponse).shipment as unknown[])[0])
  const pkg = obj(asList(shipmentNode.package as unknown[])[0])
  const activity = asList(pkg.activity as unknown[]).map((raw) => {
    const a = obj(raw)
    const status = obj(a.status)
    const addr = obj(obj(a.location).address)
    const desc = str(status.description)
    return { at: upsStamp(str(a.date), str(a.time)), text: desc, location: [str(addr.city), str(addr.country)].filter(Boolean).join(', ') || undefined, type: str(status.type) }
  })
  if (activity.length === 0) return null
  const sorted = byTime(activity)
  const latest = sorted[sorted.length - 1]
  // UPS status types: D delivered, O out for delivery, X exception, RS returned to sender.
  const status = latest.type === 'D' ? 'Delivered' : latest.type === 'O' ? 'Out for delivery' : latest.type === 'X' ? 'Exception' : undefined
  return { status, events: sorted.map(({ at, text, location }) => ({ at, text, location })) }
}

/** FedEx Track API: POST /track/v1/trackingnumbers. */
export async function fedexTrack(creds: CarrierCredentials, shipment: TrackingLookup, host: string): Promise<TrackResult> {
  const token = await oauthToken({ carrier: 'FedEx', tokenUrl: `${host}/oauth/token`, clientId: creds.values.apiKey ?? '', clientSecret: creds.values.secretKey ?? '', credentialsInBody: true })
  const res = await fetchJson<unknown>(`${host}/track/v1/trackingnumbers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json', 'X-locale': 'en_US' },
    body: JSON.stringify({ includeDetailedScans: true, trackingInfo: [{ trackingNumberInfo: { trackingNumber: shipment.trackingNumber } }] }),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(carrierRefusal('FedEx', res.status))
  const result = obj(asList(obj(asList(obj(obj(res.body).output).completeTrackResults as unknown[])[0]).trackResults as unknown[])[0])
  if (result.error) return null
  const events = asList(result.scanEvents as unknown[]).map((raw) => {
    const e = obj(raw)
    const loc = obj(e.scanLocation)
    return { at: str(e.date) || undefined, text: str(e.eventDescription), location: [str(loc.city), str(loc.countryCode)].filter(Boolean).join(', ') || undefined }
  })
  if (events.length === 0) return null
  return { status: str(obj(result.latestStatusDetail).description) || undefined, events: byTime(events) }
}

/** Australia Post Shipping and Mailing API: GET /track?tracking_ids=. Uses the ShipPing keys. */
export async function ausPostTrack(creds: CarrierCredentials, shipment: TrackingLookup): Promise<TrackResult> {
  const c = labelCredsFrom(creds.values)
  if (!c.accountNumber || !c.apiKey || !c.apiPassword) throw new Error('Australia Post tracking needs the ShipPing account number, key and password.')
  const res = await fetchJson<unknown>(`${AUSPOST_SHIPPING_BASE}/track?tracking_ids=${encodeURIComponent(shipment.trackingNumber)}`, {
    headers: { Authorization: basicAuth(c.apiKey, c.apiPassword), 'account-number': c.accountNumber, Accept: 'application/json' },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(carrierRefusal('Australia Post', res.status))
  const item = obj(asList(obj(asList(obj(res.body).tracking_results as unknown[])[0]).trackable_items as unknown[])[0])
  const events = asList(item.events as unknown[]).map((raw) => {
    const e = obj(raw)
    return { at: str(e.date) || undefined, text: str(e.description), location: str(e.location) || undefined }
  })
  if (events.length === 0) return null
  return { status: str(item.status) || undefined, events: byTime(events) }
}
