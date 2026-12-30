import { getEngine } from '@/engine'
import { customerSignature, feedExtension, parseCustomerKey } from '@/features/ecommerce/lib/feedCustomers'
import { renderFeed } from '@/features/ecommerce/lib/feedRecords'
import { rawD1 } from '@/features/ecommerce/server/db'
import { readFeedCache, writeFeedCache } from '@/features/ecommerce/server/feedCache'
import { findCustomers, readCustomerFeeds } from '@/features/ecommerce/server/feedExtra'
import { getFeed } from '@/features/ecommerce/server/feedRecords'
import { loadFeedFor } from '@/features/ecommerce/server/feeds'

export const dynamic = 'force-dynamic'

const notFound = (): Response => new Response('Not found', { status: 404 })

/** One customer's copy of a custom feed, priced for them. A wrong signature, an unchosen customer or a switched-off feed answers 404. */
export async function GET(request: Request, context: { params: Promise<{ key: string; file: string }> }): Promise<Response> {
  const { key, file } = await context.params
  const parsed = parseCustomerKey(key)
  if (!parsed) return notFound()
  const d1 = await rawD1()
  const record = await getFeed(d1, parsed.feedId).catch((): null => null)
  if (!record || !record.enabled || !file.endsWith(`.${feedExtension(record.channel)}`)) return notFound()
  if ((await customerSignature(record.token, parsed.customerId)) !== parsed.signature) return notFound()
  const settings = (await readCustomerFeeds(d1 as never))[String(record.id)]
  if (!settings?.customerIds.includes(parsed.customerId)) return notFound()

  // One stored file per customer and site address. A rebuild replaces it, so the old one is gone.
  const origin = `${new URL(request.url).origin}#${parsed.customerId}`
  const name = file.replace(/[^a-z0-9.-]/gi, '')
  const headers = (contentType: string, state: string): HeadersInit => ({ 'content-type': contentType, 'content-disposition': `inline; filename="${name}"`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex', 'x-feed-cache': state })
  const cached = await readFeedCache(d1, record.id, origin, Date.now(), record.refreshMinutes * 60_000)
  if (cached) return new Response(cached.body, { headers: headers(cached.contentType, 'hit') })
  const [customer] = await findCustomers(await getEngine(), { id: { equals: parsed.customerId } }, 1)
  if (!customer) return notFound()
  const feed = await loadFeedFor(request, record, { roles: customer.roles })
  const { body, contentType } = renderFeed(record.channel, feed.items, { title: feed.title, link: feed.link })
  await writeFeedCache(d1, record.id, origin, { body, contentType }, Date.now())
  return new Response(body, { headers: headers(contentType, 'miss') })
}
