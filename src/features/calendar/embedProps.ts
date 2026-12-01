import { CAL_VIEWS } from './model'

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '')

/** The calendar element's settings for the embed page, from its address. Anything unknown falls back to the element's own defaults. Pure. */
export function calendarElementProps(query: Record<string, string | string[] | undefined>): Record<string, unknown> {
  const view = one(query.view)
  const tz = one(query.tz).trim()
  return {
    views: 'month\nweek\nagenda\nlist',
    defaultView: (CAL_VIEWS as readonly string[]).includes(view) ? view : 'month',
    firstDay: '1',
    hours: one(query.hours) === '24' ? '24' : '12',
    density: 'comfortable',
    timeZone: /^[A-Za-z_]+(?:\/[A-Za-z_+-]+){0,2}$/.test(tz) ? tz : '',
    categories: '',
    defaultCategory: 'Events',
    colorByCategory: true,
    showFilters: true,
    showSubscribe: false,
    showBookings: one(query.bookings) === '1',
  }
}
