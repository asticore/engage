import { verifyCartToken } from '@/features/ecommerce/lib/abandonedCart'
import { rawD1, runChanges, SQL } from '@/features/ecommerce/server/db'

export const dynamic = 'force-dynamic'

/**
 * GET ?t=<signed token> shows a confirm button only. POST ?t=<signed token> stops cart reminders for that cart.
 * GET changes nothing, so mail scanners and link previews that fetch the URL cannot unsubscribe anyone.
 */
export async function GET(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get('t') ?? ''
  const verified = await verifyCartToken(process.env.ENGAGE_SECRET ?? '', token, 'unsub')
  if (!verified.ok) return new Response('This link is invalid or has expired.', { status: 400 })
  const safe = token.replace(/[^0-9a-zA-Z.\-_]/g, '')
  return new Response(`<!doctype html><meta charset="utf-8"><title>Unsubscribe</title><p>Stop cart reminders for this cart?</p><form method="post"><input type="hidden" name="t" value="${safe}"><button type="submit">Unsubscribe</button></form>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

/** POST ?t=<signed token> (or form field t) - stops cart reminders for that cart. */
export async function POST(request: Request): Promise<Response> {
  const fromUrl = new URL(request.url).searchParams.get('t')
  const fromForm = fromUrl ? null : String(((await request.formData().catch((): null => null))?.get('t')) ?? '')
  const token = fromUrl ?? fromForm ?? ''
  const verified = await verifyCartToken(process.env.ENGAGE_SECRET ?? '', token, 'unsub')
  if (!verified.ok) return new Response('This link is invalid or has expired.', { status: 400 })
  await runChanges(await rawD1(), SQL.cartUnsubscribe, verified.cartId)
  return new Response('<!doctype html><meta charset="utf-8"><title>Unsubscribed</title><p>You will not get any more cart reminders.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
