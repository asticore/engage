'use client'

import React from 'react'
import { useField } from '@/engine/ui'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { bookingOfOrder } from '@/features/bookings/orderBadge'

/** Shown on an order made for a paid booking: the service badge and a link to the Bookings list. */
export function BookingOrderPanel() {
  const lines = useField<unknown[] | undefined>({ path: 'lineItems' })
  const adminHref = useAdminHref()
  const booking = bookingOfOrder(lines.value)
  if (!booking) return null
  return (
    <div className="field-type" role="note" style={{ marginBottom: 16 }}>
      <strong>Service booking</strong>
      <p style={{ marginTop: 4 }}>
        Booking {booking.number}
        {booking.startAt ? `, ${booking.startAt.replace('T', ' ')}` : ''}. <a href={adminHref('/bookings')}>Open Bookings</a>
      </p>
    </div>
  )
}
