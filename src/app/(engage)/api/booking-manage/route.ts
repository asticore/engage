import { NextResponse } from 'next/server'

import { balanceCentsOf, hashToken, isManageToken } from '@/features/bookings/logic'
import { cancelError, confirmationEmail, rescheduleBooking, rescheduleError } from '@/features/bookings/service'
import * as store from '@/features/bookings/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { hitShared } from '@/features/security/rateLimit'
import { getFeatureFlags } from '@/utilities/features'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function shopCurrencyOf(): Promise<string> {
  try {
    const { getEngine } = await import('@/lib/engine')
    const { loadShopCurrency } = await import('@/features/ecommerce/lib/shopCurrency')
    return (await loadShopCurrency((await getEngine()) as never)) || 'AUD'
  } catch {
    return 'AUD'
  }
}

async function load(request: Request, token: unknown) {
  if (!(await getFeatureFlags()).bookings) return { response: json({ error: 'Not found' }, 404) }
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'unknown'
  if ((await hitShared(`booking-manage:${ip}`, 30)).limited) return { response: json({ error: 'Too many requests. Try again in a minute.' }, 429) }
  if (!isManageToken(token)) return { response: json({ error: 'Not found' }, 404) }
  const d1 = (await rawD1()) as never as store.D1
  const booking = await store.getBookingByTokenHash(d1, await hashToken(token)).catch((): null => null)
  if (!booking) return { response: json({ error: 'Not found' }, 404) }
  return { d1, booking }
}

const view = async (d1: store.D1, b: store.Booking) => {
  const type = await store.getType(d1, b.typeId)
  return { number: b.number, status: b.status, start: b.startAt, end: b.endAt, timeZone: b.timeZone, typeTitle: type?.title ?? 'Booking', customerName: b.customerName, cancellable: cancelError(b, new Date()) === null, typeSlug: type?.slug ?? '', canReschedule: rescheduleError(b, type, new Date()) === null, balanceCents: b.status === 'confirmed' && !b.balanceIntentId ? balanceCentsOf(b) : 0, currency: await shopCurrencyOf() }
}

/** GET ?token=: the booking behind a private link. POST { token, action: 'cancel' }: cancels it, before it starts. POST { token, action: 'payBalance' }: the card page for what is left after a deposit. */
export async function GET(request: Request): Promise<Response> {
  const found = await load(request, new URL(request.url).searchParams.get('token'))
  if (!found.booking) return found.response!
  return json(await view(found.d1, found.booking))
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch((): null => null)) as { token?: unknown; action?: unknown } | null
  const found = await load(request, body?.token)
  if (!found.booking) return found.response!
  if (body?.action === 'payBalance') {
    const { getEngine } = await import('@/lib/engine')
    const { createBalanceCheckout } = await import('@/features/bookings/payment')
    const type = await store.getType(found.d1, found.booking.typeId)
    const url = await createBalanceCheckout((await getEngine()) as never, found.booking, type?.title ?? 'Booking', String(body.token), new URL(request.url).origin).catch((): null => null)
    return url ? json({ url }) : json({ error: 'There is nothing to pay, or card payments are not available right now.' }, 409)
  }
  if (body?.action === 'reschedule') {
    const type = await store.getType(found.d1, found.booking.typeId)
    if (!type) return json({ error: 'Not found' }, 404)
    const moved = await rescheduleBooking(found.d1, found.booking, type, String((body as { start?: unknown }).start ?? ''), new Date())
    if (moved.ok === false) return json({ error: moved.error }, moved.status)
    try {
      const { getEngine } = await import('@/lib/engine')
      const engine = (await getEngine()) as never as { findGlobal: (a: unknown) => Promise<{ siteName?: string }> }
      const site = (await engine.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }).catch((): { siteName?: string } => ({}))) ?? {}
      const locale = await (await import('@/features/email/recipientLocale')).requestLocale()
      if (locale) await (await import('@/features/uiStrings')).loadStrings(locale)
      const mail = confirmationEmail(moved.booking, type.privateDetails ? (await import('@/features/uiStrings')).t('email.booking.fallbackTitle', locale) : type.title, new URL(request.url).origin, String(body.token), site.siteName || 'Our team', locale)
      await (await import('@/features/email')).sendEmail({ to: moved.booking.customerEmail, template: 'booking.confirmed', ...mail })
    } catch {
      // The booking is moved; a mail failure must not say it was not.
    }
    await (await import('@/features/bookings/webhook')).emitBookingEvent('booking.rescheduled', moved.booking, type.privateDetails ? '' : type.title)
    return json(await view(found.d1, moved.booking))
  }
  if (body?.action !== 'cancel') return json({ error: 'Unknown action.' }, 400)
  const error = cancelError(found.booking, new Date())
  if (error) return json({ error }, 409)
  const { getEngine } = await import('@/lib/engine')
  const { cancelWithRefund } = await import('@/features/bookings/payment')
  const outcome = await cancelWithRefund(found.d1, (await getEngine()) as never, found.booking)
  if (!outcome.cancelled) return json({ error: outcome.note }, 503)
  return json({ ...(await view(found.d1, { ...found.booking, status: 'cancelled' })), note: outcome.note })
}
