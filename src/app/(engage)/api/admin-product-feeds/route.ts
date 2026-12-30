import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { feedPath, parseFeedInput, renderFeed, validateFeed } from '@/features/ecommerce/lib/feedRecords'
import { rawD1 } from '@/features/ecommerce/server/db'
import { clearFeedCache } from '@/features/ecommerce/server/feedCache'
import { deleteFeed, getFeed, listFeeds, rotateFeedToken, saveFeed } from '@/features/ecommerce/server/feedRecords'
import { loadFeedFor } from '@/features/ecommerce/server/feeds'
import { getEngine } from '@/engine'
import { addressSlug, customerFeedPath, parseCustomerSettings } from '@/features/ecommerce/lib/feedCustomers'
import { findCustomers, readCustomerFeeds, writeCustomerFeed } from '@/features/ecommerce/server/feedExtra'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function guard(request: Request, write: boolean): Promise<Response | null> {
  if (write) {
    const refusal = adminRequestRefusal(request)
    if (refusal) return json({ error: refusal }, 403)
  }
  const ctx = await getAdminContext()
  if (!ctx.user) return json({ error: 'Unauthorised' }, 401)
  if (!ctx.isAdmin) return json({ error: 'Forbidden' }, 403)
  return null
}

/** GET: every feed with its address. GET ?preview=<id>: the first 20 rows and what the channel would reject. Admin only. */
export async function GET(request: Request): Promise<Response> {
  const denied = await guard(request, false)
  if (denied) return denied
  const d1 = await rawD1()
  const url = new URL(request.url)
  const search = url.searchParams.get('customers')
  if (search !== null) {
    const q = search.trim().slice(0, 80)
    const found = q ? await findCustomers(await getEngine(), { or: [{ displayName: { like: q } }, { email: { like: q } }] }, 10) : []
    return json({ customers: found.map(({ id, name }) => ({ id, name })) })
  }
  const previewId = Number(url.searchParams.get('preview'))
  if (Number.isInteger(previewId) && previewId > 0) {
    const feed = await getFeed(d1, previewId).catch((): null => null)
    if (!feed) return json({ error: 'Feed not found.' }, 404)
    const loaded = await loadFeedFor(request, feed)
    const rendered = renderFeed(feed.channel, loaded.items.slice(0, 20), { title: loaded.title, link: loaded.link })
    return json({ total: loaded.items.length, problems: validateFeed(feed.channel, loaded.items), sample: rendered.body.slice(0, 6000) })
  }
  const extra = await readCustomerFeeds(d1 as never)
  const ids = [...new Set(Object.values(extra).flatMap((e) => e.customerIds))]
  const people = new Map((ids.length ? await findCustomers(await getEngine(), { id: { in: ids } }, ids.length) : []).map((c) => [c.id, c.name]))
  const built = await lastBuilt(d1)
  const feeds = await Promise.all(
    (await listFeeds(d1)).map(async (f) => {
      const settings = extra[String(f.id)]
      const customers = settings
        ? await Promise.all(
            settings.customerIds.filter((id) => people.has(id)).map(async (id) => {
              const name = people.get(id)!
              return { id, name, url: `${url.origin}${await customerFeedPath(f, id, addressSlug(settings.addressName, name))}` }
            }),
          )
        : []
      return { ...f, url: `${url.origin}${feedPath(f)}`, lastBuiltAt: built.get(f.id) ?? null, customer: settings ? { addressName: settings.addressName, customers } : null }
    }),
  )
  return json({ feeds })
}

/** When each feed's stored file was last built, in milliseconds. A missing table means never. */
async function lastBuilt(d1: Awaited<ReturnType<typeof rawD1>>): Promise<Map<number, number>> {
  try {
    const rows = (await d1.prepare('SELECT feed_id, MAX(built_at) AS built_at FROM eg_product_feed_cache GROUP BY feed_id').bind().all<{ feed_id: number; built_at: number }>()).results
    return new Map(rows.map((r) => [Number(r.feed_id), Number(r.built_at)]))
  } catch {
    return new Map()
  }
}

/** POST { id?, ...fields } saves; { id, action: 'rotate' } makes a new address; { id, action: 'delete' } removes the feed. Admin only. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard(request, true)
  if (denied) return denied
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Send the feed details.' }, 400)
  const d1 = await rawD1()
  const id = Number(body.id)
  const hasId = Number.isInteger(id) && id > 0
  const now = new Date().toISOString()
  if (body.action === 'rotate' || body.action === 'delete') {
    if (!hasId) return json({ error: 'Pick a feed.' }, 400)
    if (body.action === 'rotate') await rotateFeedToken(d1, id, now)
    else {
      await deleteFeed(d1, id)
      await writeCustomerFeed(d1 as never, id, null)
    }
    await clearFeedCache(d1, id)
    return json({ ok: true })
  }
  const parsed = parseFeedInput(body)
  if (parsed.ok === false) return json({ error: parsed.error }, 400)
  if (hasId && !(await getFeed(d1, id).catch((): null => null))) return json({ error: 'Feed not found.' }, 404)
  await saveFeed(d1, hasId ? id : null, parsed.feed, now)
  const savedId = hasId ? id : Math.max(...(await listFeeds(d1)).map((f) => f.id))
  await writeCustomerFeed(d1 as never, savedId, body.perCustomer === true ? parseCustomerSettings(body) : null)
  if (hasId) await clearFeedCache(d1, id)
  return json({ ok: true, id: savedId })
}
