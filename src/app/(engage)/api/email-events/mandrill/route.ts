import { parseMandrillEvents } from '@/features/email/providerEvents'
import { recordProviderEvents } from '@/features/email/providerFeed'
import { verifyMandrill } from '@/features/email/providerSignatures'

export const dynamic = 'force-dynamic'

const MAX_EVENT_AGE_SECONDS = 3600

/**
 * Mandrill webhook (hard bounces and spam reports). Signed: set MANDRILL_WEBHOOK_KEY to the key Mandrill
 * shows for the webhook. The signature covers the full URL, so the webhook URL in Mandrill must be the
 * exact address of this route, with its `key` if one is used.
 */
export async function POST(request: Request): Promise<Response> {
  const form = await request.formData().catch((): null => null)
  if (!form) return new Response('Unauthorised.', { status: 401 })
  const fields: Record<string, string> = {}
  for (const [name, value] of form.entries()) if (typeof value === 'string') fields[name] = value
  const given = request.headers.get('X-Mandrill-Signature') ?? ''
  if (!(await verifyMandrill(request.url, fields, process.env.MANDRILL_WEBHOOK_KEY ?? '', given))) {
    return new Response('Unauthorised.', { status: 401 })
  }
  let events: unknown = []
  try {
    events = JSON.parse(fields.mandrill_events ?? '[]')
  } catch {
    events = []
  }
  // The signature has no timestamp, so a captured request could be replayed. Each event carries its own `ts` (unix seconds): drop old or undated ones.
  const cutoff = Date.now() / 1000 - MAX_EVENT_AGE_SECONDS
  if (Array.isArray(events)) events = events.filter((item) => typeof (item as { ts?: unknown })?.ts === 'number' && (item as { ts: number }).ts >= cutoff)
  const recorded = await recordProviderEvents('mandrill', parseMandrillEvents(events))
  return Response.json({ ok: true, recorded })
}
