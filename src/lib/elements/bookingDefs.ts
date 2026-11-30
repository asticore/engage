import type { ElementDef } from './registry'

/**
 * Booking widget element. Server rendered (registered in SITE_ELEMENT_TYPES) because it needs the Bookings switch and the
 * booking type. The renderer is src/components/blocks/elements/BookingWidgetServer.tsx. It shows nothing while Bookings is off
 * or when the booking type is missing or switched off.
 */
export const BOOKING_ELEMENTS: ElementDef[] = [
  {
    type: 'booking-widget', label: 'Booking', icon: String.fromCodePoint(0x1f4c5), category: 'commerce',
    description: 'Lets visitors pick a day and time and book, right on the page. Set up the booking type and its hours in Settings > Bookings. Shows nothing while Bookings is off.',
    fields: [
      { name: 'type', label: 'Booking type address', type: 'text', helpText: 'The address of the booking type from Settings > Bookings, for example haircut. The booking page is at /book/haircut.' },
    ],
    defaultProps: () => ({ type: '' }),
  },
]
