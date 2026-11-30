import type { Booking } from './store'

export type BookingEvent = 'booking.made' | 'booking.cancelled' | 'booking.rescheduled'

/** The fields a booking webhook may send (the allowlist in `webhooks/events.ts` filters again). Pure. */
export function bookingEventData(booking: Booking, typeTitle: string): Record<string, unknown> {
  return { id: booking.id, source: 'booking', number: booking.number, typeId: booking.typeId, typeTitle, status: booking.status, startAt: booking.startAt, endAt: booking.endAt, customerName: booking.customerName, customerEmail: booking.customerEmail, amount: booking.amountCents, createdAt: new Date().toISOString() }
}

/** Tells the shop's webhooks and notification rules about a booking. Never throws and never delays the booking. */
export async function emitBookingEvent(event: BookingEvent, booking: Booking, typeTitle: string): Promise<void> {
  try {
    const { emitWebhookEvent } = await import('@/features/webhooks/emit')
    await emitWebhookEvent(event, bookingEventData(booking, typeTitle))
  } catch {
    // A webhook that cannot be queued never fails the booking.
  }
}
