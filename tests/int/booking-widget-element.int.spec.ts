import { describe, expect, it } from 'vitest'

import { BOOKING_WIDGET_COMPONENTS, bookingSlugOf } from '@/components/blocks/elements/BookingWidgetServer'
import { getElementDef } from '@/lib/elements/registry'
import { SITE_ELEMENT_TYPES } from '@/lib/elements/wave38Defs'

describe('booking widget element (12b)', () => {
  it('is registered as a server element with defaults', () => {
    expect(getElementDef('booking-widget')?.defaultProps()).toEqual({ type: '' })
    expect(SITE_ELEMENT_TYPES.has('booking-widget')).toBe(true)
    expect(BOOKING_WIDGET_COMPONENTS['booking-widget']).toBeTypeOf('function')
  })
  it('accepts only a clean booking type address', () => {
    expect(bookingSlugOf({ type: ' Haircut ' })).toBe('haircut')
    expect(bookingSlugOf({ type: 'deep-tissue-60' })).toBe('deep-tissue-60')
    expect(bookingSlugOf({ type: '../admin' })).toBe('')
    expect(bookingSlugOf({ type: 'a b' })).toBe('')
    expect(bookingSlugOf({})).toBe('')
  })
})
