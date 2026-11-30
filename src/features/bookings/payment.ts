import type Stripe from 'stripe'

import { formatMoney } from '@/features/ecommerce/lib/money'
import { loadShopCurrency } from '@/features/ecommerce/lib/shopCurrency'
import { calcTax } from '@/features/ecommerce/lib/tax'
import { loadShopConfig } from '@/features/ecommerce/server/pricing'
import { loadPaymentSettings, resolveStripeSecret } from '@/features/ecommerce/payments/config'
import { getStripeClient } from '@/features/ecommerce/payments/stripeAdapter'

import { HOLD_MINUTES, balanceCentsOf, shownTitle, depositCentsFor, holdActive, paidCentsOf, refundCentsFor, staffRefundCents } from './logic'
import { confirmationEmail } from './service'
import { createOrderForBooking, syncOrderPaid, syncOrderRefund } from './orderLink'
import * as store from './store'
import { emitBookingEvent } from './webhook'

/**
 * Paid bookings. A booking on a priced type starts as pending_payment and holds its time for HOLD_MINUTES while the
 * customer pays on Stripe's page. The payment_intent.succeeded webhook confirms it (metadata.bookingId); a payment that
 * lands after the hold ran out is refunded in full. A customer cancelling a paid booking gets the whole payment back
 * when the cancel is far enough ahead (the type's refund window), otherwise nothing.
 */

type Engine = { findGlobal: (a: unknown) => Promise<Record<string, unknown> | null>; find: (a: unknown) => Promise<{ docs: Record<string, unknown>[] }> }

/** The Stripe client for the shop, or null while card payments are not set up. */
async function stripeFor(engine: Engine): Promise<Stripe | null> {
  const settings = await loadPaymentSettings(engine as never)
  const key = resolveStripeSecret(settings)
  return key ? getStripeClient(key) : null
}

/**
 * What a booking costs with the shop's tax settings (standard class, the shop's default country, since a booking has no
 * address). Prices that include tax stay as they are; prices that exclude tax get the tax added, so `amountCents` is always
 * the whole amount the customer pays. `taxCents` is the tax inside it.
 */
export async function bookingPricing(engine: Engine, priceCents: number): Promise<{ amountCents: number; taxCents: number }> {
  if (priceCents <= 0) return { amountCents: 0, taxCents: 0 }
  try {
    const cfg = await loadShopConfig(engine as never)
    const res = calcTax({ lines: [{ key: 'booking', amountCents: priceCents, taxClass: 'standard' }], rates: cfg.rates, settings: cfg.tax, address: { country: cfg.tax.defaultCountry } })
    return { amountCents: priceCents + res.addedCents, taxCents: res.taxCents }
  } catch {
    return { amountCents: priceCents, taxCents: 0 }
  }
}

/** The tax inside an amount the customer already paid (the amount includes it). */
export async function taxInside(engine: Engine, grossCents: number): Promise<number> {
  if (grossCents <= 0) return 0
  try {
    const cfg = await loadShopConfig(engine as never)
    return calcTax({ lines: [{ key: 'booking', amountCents: grossCents, taxClass: 'standard' }], rates: cfg.rates, settings: { ...cfg.tax, pricesIncludeTax: true }, address: { country: cfg.tax.defaultCountry } }).taxCents
  } catch {
    return 0
  }
}

/** A Stripe Checkout Session for one unpaid booking. Returns the page address, or null when cards are not set up. */
export async function createBookingCheckout(engine: Engine, booking: store.Booking, typeTitle: string, token: string, origin: string, depositPercent = 0, holdMinutes = HOLD_MINUTES): Promise<string | null> {
  const stripe = await stripeFor(engine)
  if (!stripe) return null
  const currency = (await loadShopCurrency(engine as never)).toLowerCase()
  const meta = { bookingId: String(booking.id), bookingToken: token }
  const dueNow = depositCentsFor(booking.amountCents, depositPercent)
  const label = dueNow < booking.amountCents ? `${typeTitle} (${booking.number}), deposit` : `${typeTitle} (${booking.number})`
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: booking.customerEmail,
    line_items: [{ quantity: 1, price_data: { currency, unit_amount: dueNow, product_data: { name: label.slice(0, 250) } } }],
    payment_intent_data: { metadata: meta },
    metadata: meta,
    expires_at: Math.floor(Date.now() / 1000) + Math.max(HOLD_MINUTES, holdMinutes) * 60 + 60,
    success_url: `${origin}/book/manage/${token}?paid=1`,
    cancel_url: `${origin}/book/manage/${token}`,
  })
  return session.url ?? null
}

/**
 * A Stripe Checkout Session for what is left to pay after a deposit. Returns the page address, or null when cards are not set up
 * or nothing is left. The customer reaches it from the private booking page, so the token is the one in that link.
 */
export async function createBalanceCheckout(engine: Engine, booking: store.Booking, typeTitle: string, token: string, origin: string): Promise<string | null> {
  const due = booking.status === 'confirmed' && !booking.balanceIntentId ? balanceCentsOf(booking) : 0
  if (due <= 0) return null
  const stripe = await stripeFor(engine)
  if (!stripe) return null
  const currency = (await loadShopCurrency(engine as never)).toLowerCase()
  const meta = { bookingId: String(booking.id), bookingToken: token, kind: 'balance' }
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: booking.customerEmail,
    line_items: [{ quantity: 1, price_data: { currency, unit_amount: due, product_data: { name: `${typeTitle} (${booking.number}), balance`.slice(0, 250) } } }],
    payment_intent_data: { metadata: meta },
    metadata: meta,
    success_url: `${origin}/book/manage/${token}?paid=1`,
    cancel_url: `${origin}/book/manage/${token}`,
  })
  return session.url ?? null
}

export type PaidResult = 'confirmed' | 'refunded-late' | 'already' | 'unknown' | 'balance-paid'

/**
 * The webhook side. Confirms the booking and sends the confirmation email (the private link comes from the intent's
 * metadata, because only a hash of it is stored). Safe to replay.
 */
export async function onBookingPaid(d1: store.D1, engine: Engine, intent: Pick<Stripe.PaymentIntent, 'id' | 'amount_received' | 'metadata'>, origin: string, now = new Date()): Promise<PaidResult> {
  const id = Number(intent.metadata?.bookingId)
  if (!Number.isInteger(id) || id <= 0) return 'unknown'
  const booking = await store.getBooking(d1, id)
  if (!booking) return 'unknown'
  if (intent.metadata?.kind === 'balance') {
    // The rest of the price, paid online after a deposit. Recorded once; a replay changes nothing.
    if (booking.balanceIntentId === intent.id || booking.status !== 'confirmed') return 'already'
    const recorded = await store.markBalancePaid(d1, id, intent.id, paidCentsOf(booking) + intent.amount_received, now.toISOString())
    if (recorded) await syncOrderPaid(engine as never, { ...booking, paidCents: paidCentsOf(booking) + intent.amount_received })
    return recorded ? 'balance-paid' : 'already'
  }
  if (booking.status !== 'pending_payment') {
    if (booking.paymentIntentId === intent.id) return 'already'
    // Paid after the hold was released: give the money back.
    const stripe = await stripeFor(engine)
    if (stripe && booking.paymentIntentId === null && booking.refundedCents === 0) {
      await stripe.refunds.create({ payment_intent: intent.id })
      await store.setRefunded(d1, id, intent.amount_received, now.toISOString())
    }
    return 'refunded-late'
  }
  if (!(await store.markPaid(d1, id, intent.id, now.toISOString(), intent.amount_received))) return 'already'
  try {
    const type = await store.getType(d1, booking.typeId)
    const site = (await engine.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }).catch((): null => null)) as { siteName?: string } | null
    const token = String(intent.metadata?.bookingToken ?? '')
    const { localeForRecipient } = await import('@/features/email/recipientLocale')
    const { loadStrings, t } = await import('@/features/uiStrings')
    const locale = await localeForRecipient(engine as never, booking.customerEmail).catch((): null => null)
    if (locale) await loadStrings(locale)
    await emitBookingEvent('booking.made', { ...booking, status: 'confirmed' }, shownTitle(type, ''))
    const taxCents = await taxInside(engine, booking.amountCents)
    await createOrderForBooking(d1, engine as never, { ...booking, status: 'confirmed', paymentIntentId: intent.id, paidCents: intent.amount_received }, shownTitle(type, t('email.booking.fallbackTitle', locale)), { taxCents, currency: (await loadShopCurrency(engine as never)) || 'AUD' })
    const taxNote = taxCents > 0 ? t('store.booking.taxIncluded', locale, { amount: formatMoney(taxCents, (await loadShopCurrency(engine as never)) || 'AUD') }) : ''
    const mail = confirmationEmail({ ...booking, status: 'confirmed' }, shownTitle(type, t('email.booking.fallbackTitle', locale)), origin, token, site?.siteName || 'Our team', locale, taxNote)
    const { sendEmail } = await import('@/features/email')
    await sendEmail({ to: booking.customerEmail, template: 'booking.confirmed', ...mail })
  } catch {
    // The booking is confirmed; a mail failure must not fail the webhook.
  }
  return 'confirmed'
}

/**
 * Sends a refund of `cents` for a booking, taking from the balance payment first and then the deposit (or only payment).
 * Each payment can only give back what it still holds, so a refund bigger than one payment is split. Returns what was refunded,
 * which is less than asked only when the payments hold less than that.
 */
export async function refundAcross(stripe: Pick<Stripe, 'refunds' | 'paymentIntents'>, booking: Pick<store.Booking, 'balanceIntentId' | 'paymentIntentId'>, cents: number): Promise<number> {
  let left = cents
  let done = 0
  for (const id of [booking.balanceIntentId, booking.paymentIntentId]) {
    if (!id || left <= 0) continue
    const intent = await stripe.paymentIntents.retrieve(id)
    const already = (await stripe.refunds.list({ payment_intent: id, limit: 100 })).data.reduce((n, r) => (r.status === 'failed' || r.status === 'canceled' ? n : n + r.amount), 0)
    const take = Math.min(left, Math.max(0, (intent.amount_received ?? 0) - already))
    if (take <= 0) continue
    await stripe.refunds.create({ payment_intent: id, amount: take })
    left -= take
    done += take
  }
  return done
}

/**
 * Cancels a booking and refunds by the type's policy. Returns what happened for the customer to read. A booking still
 * waiting for payment is just released. The caller has already checked who may cancel and that it has not started.
 */
export async function cancelWithRefund(d1: store.D1, engine: Engine, booking: store.Booking, now = new Date()): Promise<{ cancelled: boolean; refundedCents: number; note: string }> {
  const type = await store.getType(d1, booking.typeId)
  const tr = await (await import('@/features/uiStrings/requestText')).requestText()
  let refunded = 0
  let note = ''
  if (booking.paymentIntentId && booking.amountCents > 0) {
    refunded = refundCentsFor({ amountCents: paidCentsOf(booking), refundedCents: booking.refundedCents, refundHours: type?.refundHours ?? 24, startMs: booking.startMs, now })
    if (refunded > 0) {
      const stripe = await stripeFor(engine)
      if (!stripe) return { cancelled: false, refundedCents: 0, note: tr('store.manage.refundUnreachable') }
      refunded = await refundAcross(stripe, booking, refunded)
      await store.setRefunded(d1, booking.id, booking.refundedCents + refunded, now.toISOString())
      await syncOrderRefund(engine as never, booking, booking.refundedCents + refunded)
      note = tr('store.manage.refunded', { amount: formatMoney(refunded, (await loadShopCurrency(engine as never)) || 'AUD') })
    } else {
      note = tr('store.manage.noRefund', { hours: type?.refundHours ?? 24 })
    }
  }
  await store.setBookingStatus(d1, booking.id, 'cancelled', now.toISOString())
  await emitBookingEvent('booking.cancelled', { ...booking, status: 'cancelled' }, shownTitle(type, ''))
  return { cancelled: true, refundedCents: refunded, note }
}

/** Cron: releases the time of unpaid bookings whose hold ran out. Returns how many. */
export async function releaseExpiredHolds(d1: store.D1, now: Date): Promise<number> {
  let released = 0
  try {
    const holds = new Map((await store.listTypes(d1)).map((t) => [t.id, t.holdMinutes]))
    for (const booking of await store.pendingPayment(d1)) {
      if (booking.createdAtMs > 0 && holdActive(booking.createdAtMs, now, holds.get(booking.typeId))) continue
      await store.setBookingStatus(d1, booking.id, 'cancelled', now.toISOString())
      released += 1
    }
  } catch {
    // Bookings not set up yet.
  }
  return released
}

/**
 * A refund staff ask for from the bookings list, whole or partial, at any time (the cancel-window rule only limits
 * customers). The booking keeps its status. Returns the refunded cents or an error to show.
 */
export async function staffRefund(d1: store.D1, engine: Engine, booking: store.Booking, requested: unknown, now = new Date()): Promise<{ ok: true; refundedCents: number; totalRefundedCents: number } | { ok: false; error: string }> {
  if (!booking.paymentIntentId || paidCentsOf(booking) <= 0) return { ok: false, error: 'This booking was not paid by card here.' }
  const plan = staffRefundCents({ amountCents: paidCentsOf(booking), refundedCents: booking.refundedCents, requested })
  if (plan.ok === false) return plan
  const stripe = await stripeFor(engine)
  if (!stripe) return { ok: false, error: 'Card payments are not set up, so the refund could not be sent.' }
  let sent = 0
  try {
    sent = await refundAcross(stripe, booking, plan.cents)
  } catch {
    return { ok: false, error: 'The payment provider refused the refund. Check the payment in your Stripe dashboard.' }
  }
  if (sent <= 0) return { ok: false, error: 'The payments on this booking hold nothing more to refund. Check them in your Stripe dashboard.' }
  const total = booking.refundedCents + sent
  await store.setRefunded(d1, booking.id, total, now.toISOString())
  await syncOrderRefund(engine as never, booking, total)
  return { ok: true, refundedCents: sent, totalRefundedCents: total }
}
