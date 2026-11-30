/** The booking a paid-booking order was made for (see orderLink.ts), read from the order's lineItems. Pure and safe in the browser. */
export type OrderBooking = { id: number; number: string; startAt: string }

export function bookingOfOrder(lineItems: unknown): OrderBooking | null {
  for (const line of Array.isArray(lineItems) ? lineItems : []) {
    const b = (line as { booking?: { id?: unknown; number?: unknown; startAt?: unknown } } | null)?.booking
    const id = Number(b?.id)
    if (b && Number.isInteger(id) && id > 0) return { id, number: String(b.number ?? ''), startAt: String(b.startAt ?? '') }
  }
  return null
}
