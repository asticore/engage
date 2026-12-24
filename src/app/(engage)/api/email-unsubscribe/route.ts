import { resolveD1Binding } from '@/cms/db/connect'
import { isMissingFeatureTable } from '@/localapi/missingFeatureTable'
import { suppressAddress } from '@/features/email/suppression'
import { verifyUnsubscribeToken } from '@/features/email/unsubscribe'
import { linkPage } from '@/features/email/linkPage'

export const dynamic = 'force-dynamic'

/**
 * One-click unsubscribe for reminder and marketing mail (see src/features/email/unsubscribe.ts).
 *
 * GET shows a confirm button and changes nothing, so a mail scanner that follows
 * links cannot unsubscribe someone. POST does it: this is the button on the page,
 * and also the one-click request that mail clients send from the List-Unsubscribe-Post header.
 */

async function handle(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get('t') ?? ''
  const email = await verifyUnsubscribeToken(process.env.ENGAGE_SECRET ?? '', token)
  if (!email) return linkPage('This link is not valid', 'The link may be incomplete or damaged. Use the newest email you received, or ask the sender to send it again.', { status: 400 })

  if (request.method === 'GET') {
    return linkPage('Unsubscribe', `Stop reminder and marketing emails to ${email}?`, { button: 'Unsubscribe' })
  }

  await suppressAddress(email, 'unsubscribed', 'link')
  const d1 = await resolveD1Binding()
  // Keep the abandoned-cart switch in step, so cart reminders stop for this address too.
  // No shop tables on a site where the shop has never been switched on: nothing to keep in step.
  await d1.prepare('UPDATE eg_carts SET unsubscribed = 1 WHERE lower(email) = ?').bind(email).run().catch((error: unknown) => {
    if (!isMissingFeatureTable(error)) throw error
  })
  return linkPage('You are unsubscribed', 'You will not get any more reminder or marketing emails from this site. Emails about orders, bookings and sign-in still arrive.')
}

export const GET = handle
export const POST = handle
