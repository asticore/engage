import * as store from './store'

/**
 * A booking is an order (Task 31, 12b). When a booking is paid an order is made for it, so bookings, event tickets and
 * shop sales share one place for refunds, exports, tax and the customer's account. The order has no product: its one
 * line carries the booking's title, time and number in lineItems. Every function here is best effort and never throws,
 * because a booking is already confirmed and paid when they run.
 */

type OrderEngine = {
  create: (a: unknown) => Promise<{ id?: number | string }>
  update: (a: unknown) => Promise<unknown>
}

/** The one order line for a booking. Pure, so it can be tested. */
export function bookingOrderLine(booking: Pick<store.Booking, 'id' | 'number' | 'typeId' | 'resourceId' | 'startAt' | 'startMs' | 'units' | 'amountCents'>, title: string, taxCents: number): Record<string, unknown> {
  const quantity = Math.max(1, booking.units)
  return {
    productId: 0,
    name: `${title} (${booking.number})`,
    sku: null,
    quantity,
    unitCents: Math.round(booking.amountCents / quantity),
    lineCents: booking.amountCents,
    discountCents: 0,
    taxCents,
    booking: { id: booking.id, number: booking.number, typeId: booking.typeId, resourceId: booking.resourceId, startAt: booking.startAt, startMs: booking.startMs },
  }
}

/** What the order shows as paid so far. A deposit booking shows the deposit, then the whole price once the balance is paid. */
export function orderAmountFor(booking: Pick<store.Booking, 'amountCents' | 'paidCents'>): number {
  return Math.min(booking.amountCents, Math.max(0, booking.paidCents))
}

/** Makes the order for a freshly paid booking and links it. Returns the order id, or null when none was made. */
export async function createOrderForBooking(d1: store.D1, engine: OrderEngine, booking: store.Booking, title: string, opts: { taxCents: number; currency: string }): Promise<number | null> {
  try {
    if (booking.orderId || booking.amountCents <= 0) return booking.orderId
    const paid = orderAmountFor(booking)
    const deposit = paid < booking.amountCents
    const order = await engine.create({
      collection: 'orders',
      overrideAccess: true,
      data: {
        items: [],
        lineItems: [bookingOrderLine(booking, title, opts.taxCents)],
        customerEmail: booking.customerEmail.trim().toLowerCase(),
        shippingAddress: { firstName: booking.customerName },
        status: 'processing',
        amount: paid,
        subtotal: paid,
        taxTotal: opts.taxCents,
        pricesIncludeTax: true,
        currency: opts.currency.toUpperCase(),
        paymentIntentId: booking.paymentIntentId ?? undefined,
        customerNote: deposit ? `Booking ${booking.number}: deposit paid, balance due ${(booking.amountCents - paid) / 100}` : `Booking ${booking.number}`,
      },
    })
    const id = Number(order?.id)
    if (!Number.isInteger(id) || id <= 0) return null
    return (await store.setOrderId(d1, booking.id, id)) ? id : null
  } catch {
    return null
  }
}

/** After the balance is paid: the order now shows the whole price. */
export async function syncOrderPaid(engine: OrderEngine, booking: Pick<store.Booking, 'orderId' | 'amountCents' | 'paidCents' | 'number'>): Promise<void> {
  if (!booking.orderId) return
  try {
    const paid = orderAmountFor(booking)
    await engine.update({ collection: 'orders', id: booking.orderId, overrideAccess: true, context: { skipOrderHooks: true }, data: { amount: paid, subtotal: paid, customerNote: `Booking ${booking.number}` } })
  } catch {
    // The order is a copy of the booking; the booking stays the record.
  }
}

/** After a refund: the order shows what was given back, and moves to refunded when everything paid went back. */
export async function syncOrderRefund(engine: OrderEngine, booking: Pick<store.Booking, 'orderId' | 'paidCents'>, totalRefundedCents: number): Promise<void> {
  if (!booking.orderId) return
  try {
    const all = booking.paidCents > 0 && totalRefundedCents >= booking.paidCents
    await engine.update({ collection: 'orders', id: booking.orderId, overrideAccess: true, context: { skipOrderHooks: true }, data: { refundedTotal: totalRefundedCents, ...(all ? { status: 'refunded' } : {}) } })
  } catch {
    // Same as above.
  }
}

/**
 * Cron: makes the order for paid bookings that have none, such as bookings paid before bookings became orders.
 * A few per run, oldest first; each booking links once, so reruns are safe. Returns how many orders were made.
 */
export async function backfillBookingOrders(d1: store.D1, engine: OrderEngine & { findGlobal?: unknown }, currency: string, limit = 20): Promise<number> {
  let made = 0
  try {
    const rows = await store.paidWithoutOrder(d1, limit)
    const titles = new Map((await store.listTypes(d1)).map((t) => [t.id, t.title]))
    for (const booking of rows) {
      const id = await createOrderForBooking(d1, engine, booking, titles.get(booking.typeId) || 'Booking', { taxCents: 0, currency })
      if (id) made += 1
    }
  } catch {
    // Bookings not set up yet.
  }
  return made
}
