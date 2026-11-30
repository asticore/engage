import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { feedKeyFor, hoursToText, isBookingStatus, parseHoursText, parseOverride, parseResourceInput, parseTypeInput, resourceIdsForStaff } from '@/features/bookings/logic'
import * as store from '@/features/bookings/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { adminRequestRefusal } from '@/features/forms/origin'
import { resolveAccess } from '@/features/roles/permissions'
import { getFeatureFlags } from '@/utilities/features'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

type Guard = { response: Response } | { staff: { email: string } | null }

/** Admins do everything. A signed-in user with the bookings permission is "staff": they see and act on the bookings of the people or places linked to their email only. */
async function guard(request: Request, write: boolean): Promise<Guard> {
  if (write) {
    const refusal = adminRequestRefusal(request)
    if (refusal) return { response: json({ error: refusal }, 403) }
  }
  const ctx = await getAdminContext()
  if (!ctx.user) return { response: json({ error: 'Unauthorised' }, 401) }
  const staffOk = !ctx.isAdmin && resolveAccess(ctx.user as never, 'bookings', write ? 'update' : 'read') === 'all'
  if (!ctx.isAdmin && !staffOk) return { response: json({ error: 'Forbidden' }, 403) }
  if (!(await getFeatureFlags()).bookings) return { response: json({ error: 'Switch Bookings on in Site Settings first.' }, 409) }
  return { staff: ctx.isAdmin ? null : { email: String((ctx.user as { email?: unknown }).email ?? '') } }
}

/** GET: resources with their hours and overrides, booking types and recent bookings. Admin, or staff for their own people or places (`staffMode`). */
export async function GET(request: Request): Promise<Response> {
  const checked = await guard(request, false)
  if ('response' in checked) return checked.response
  const d1 = (await rawD1()) as never as store.D1
  const everyone = await store.listResources(d1)
  const own = checked.staff ? new Set(resourceIdsForStaff(everyone, checked.staff.email)) : null
  const resources = own ? everyone.filter((r) => own.has(r.id)) : everyone
  const secret = process.env.ENGAGE_SECRET || ''
  const detailed = await Promise.all(resources.map(async (r) => ({ ...r, feedKey: await feedKeyFor(secret, r.id), hours: hoursToText(await store.rulesFor(d1, r.id)), overrides: await store.overridesFor(d1, r.id) })))
  const status = new URL(request.url).searchParams.get('status')
  const bookings = await store.listBookings(d1, { status: isBookingStatus(status) ? status : undefined })
  if (own) {
    const types = (await store.listTypes(d1)).filter((t) => t.resourceId !== null && own.has(t.resourceId))
    return json({ staffMode: true, resources: detailed.map((r) => ({ ...r, feedKey: '' })), types, bookings: bookings.filter((b) => own.has(b.resourceId)) })
  }
  return json({ resources: detailed, types: await store.listTypes(d1), bookings })
}

/** POST { action, ... }: saveResource, deleteResource, setHours, addOverride, deleteOverride, saveType, deleteType, setStatus, refund. Admin only, except setStatus and refund for staff on their own people or places. */
export async function POST(request: Request): Promise<Response> {
  const checked = await guard(request, true)
  if ('response' in checked) return checked.response
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Send the details.' }, 400)
  const d1 = (await rawD1()) as never as store.D1
  const now = new Date().toISOString()
  const id = Number(body.id)
  const hasId = Number.isInteger(id) && id > 0
  if (checked.staff) {
    // Staff may only mark or refund bookings of their own people or places.
    if (body.action !== 'setStatus' && body.action !== 'refund') return json({ error: 'Forbidden' }, 403)
    const target = hasId ? await store.getBooking(d1, id) : null
    const own = new Set(resourceIdsForStaff(await store.listResources(d1), checked.staff.email))
    if (!target || !own.has(target.resourceId)) return json({ error: 'Forbidden' }, 403)
  }
  switch (body.action) {
    case 'saveResource': {
      const parsed = parseResourceInput(body)
      if (parsed.ok === false) return json({ error: parsed.error }, 400)
      await store.saveResource(d1, hasId ? id : null, parsed.value, now)
      return json({ ok: true })
    }
    case 'deleteResource':
      if (!hasId) return json({ error: 'Pick one.' }, 400)
      await store.deleteResource(d1, id)
      return json({ ok: true })
    case 'setHours': {
      if (!hasId || !(await store.getResource(d1, id))) return json({ error: 'Pick a person or place first.' }, 400)
      const parsed = parseHoursText(typeof body.hours === 'string' ? body.hours : '')
      if (parsed.ok === false) return json({ error: parsed.error }, 400)
      await store.setRules(d1, id, parsed.rules)
      return json({ ok: true })
    }
    case 'addOverride': {
      const resourceId = Number(body.resourceId)
      if (!Number.isInteger(resourceId) || !(await store.getResource(d1, resourceId))) return json({ error: 'Pick a person or place first.' }, 400)
      const parsed = parseOverride(body)
      if (parsed.ok === false) return json({ error: parsed.error }, 400)
      await store.addOverride(d1, resourceId, parsed.value)
      return json({ ok: true })
    }
    case 'deleteOverride':
      if (!hasId) return json({ error: 'Pick one.' }, 400)
      await store.deleteOverride(d1, id)
      return json({ ok: true })
    case 'saveType': {
      const parsed = parseTypeInput(body)
      if (parsed.ok === false) return json({ error: parsed.error }, 400)
      const error = await store.saveType(d1, hasId ? id : null, parsed.value, now)
      return error ? json({ error }, 409) : json({ ok: true })
    }
    case 'deleteType':
      if (!hasId) return json({ error: 'Pick one.' }, 400)
      await store.deleteType(d1, id)
      return json({ ok: true })
    case 'setStatus': {
      if (!hasId || !isBookingStatus(body.status)) return json({ error: 'Pick a booking and a status.' }, 400)
      await store.setBookingStatus(d1, id, body.status, now)
      if (body.status === 'cancelled') {
        const changed = await store.getBooking(d1, id)
        if (changed) await (await import('@/features/bookings/webhook')).emitBookingEvent('booking.cancelled', changed, (await store.getType(d1, changed.typeId).then((t) => (t?.privateDetails ? '' : (t?.title ?? '')))))
      }
      return json({ ok: true })
    }
    case 'refund': {
      if (!hasId) return json({ error: 'Pick a booking.' }, 400)
      const booking = await store.getBooking(d1, id)
      if (!booking) return json({ error: 'That booking was not found.' }, 404)
      const { getEngine } = await import('@/lib/engine')
      const { staffRefund } = await import('@/features/bookings/payment')
      const result = await staffRefund(d1, (await getEngine()) as never, booking, body.amount)
      if (result.ok === false) return json({ error: result.error }, 409)
      return json({ ok: true, refundedCents: result.refundedCents, totalRefundedCents: result.totalRefundedCents })
    }
    default:
      return json({ error: 'Unknown action.' }, 400)
  }
}
