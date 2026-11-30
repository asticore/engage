import { feedKeyOk } from '@/features/bookings/logic'
import { resourceCalendar } from '@/features/bookings/service'
import * as store from '@/features/bookings/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { getFeatureFlags } from '@/utilities/features'

export const dynamic = 'force-dynamic'

/** GET ?resource=&key=: a calendar feed (iCalendar) of one person or place's upcoming bookings, for staff to subscribe to. The key is shown in the bookings screen. */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const id = Number(params.get('resource'))
  if (!(await getFeatureFlags()).bookings || !Number.isInteger(id) || id <= 0 || !(await feedKeyOk(process.env.ENGAGE_SECRET || '', id, params.get('key')))) return new Response('Not found', { status: 404 })
  const d1 = (await rawD1()) as never as store.D1
  const resource = await store.getResource(d1, id).catch((): null => null)
  if (!resource) return new Response('Not found', { status: 404 })
  const bookings = await store.listForResource(d1, id, Date.now() - 7 * 86_400_000).catch((): store.Booking[] => [])
  const titles = new Map((await store.listTypes(d1).catch((): store.BookingType[] => [])).map((t) => [t.id, t.privateDetails ? 'Appointment' : t.title]))
  return new Response(resourceCalendar(bookings, titles, resource.title, new URL(request.url).origin), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'private, no-store' } })
}
