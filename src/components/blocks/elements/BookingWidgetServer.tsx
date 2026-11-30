import React from 'react'

import { BookingWidget } from '@/features/bookings/BookingWidget'

/**
 * Booking widget element (def: src/lib/elements/bookingDefs.ts): the same pick-a-time form as the /book/<type> page,
 * placed in a page. Renders nothing while Bookings is off or the booking type is missing or switched off.
 */

type P = Record<string, unknown>

/** The booking type address a block asks for, cleaned, or '' when it is not usable. */
export function bookingSlugOf(props: P): string {
  const raw = typeof props.type === 'string' ? props.type.trim().toLowerCase() : ''
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw) && raw.length <= 80 ? raw : ''
}

export async function BookingWidgetElement(props: P): Promise<React.ReactElement | null> {
  try {
    const slug = bookingSlugOf(props)
    if (!slug) return null
    const { getFeatureFlags } = await import('@/utilities/features')
    if (!(await getFeatureFlags()).bookings) return null
    const store = await import('@/features/bookings/store')
    const { rawD1 } = await import('@/features/ecommerce/server/db')
    const type = await store.getTypeBySlug((await rawD1()) as never as import('@/features/bookings/store').D1, slug).catch((): null => null)
    if (!type || !type.active) return null
    return <BookingWidget slug={slug} />
  } catch {
    return null
  }
}

export const BOOKING_WIDGET_COMPONENTS: Record<string, React.ComponentType<P>> = {
  'booking-widget': BookingWidgetElement as never,
}
