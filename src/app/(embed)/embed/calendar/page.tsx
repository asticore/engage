import { CalendarElement } from '@/components/blocks/elements/CalendarServer'
import { calendarElementProps } from '@/features/calendar/embedProps'

export const dynamic = 'force-dynamic'

/**
 * /embed/calendar - the events calendar on its own, for another website to put in an iframe. Only the websites
 * listed in Site Settings (Calendar) may frame it: the response headers come from decideCalendarEmbedFrame in the
 * request guard. Query options (view, bookings, tz, hours) are read through calendarElementProps.
 */
export default async function EmbedCalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const element = await CalendarElement(calendarElementProps(await searchParams))
  return <main style={{ padding: 8 }}>{element}</main>
}
