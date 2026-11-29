import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { readOutboundLinks, saveOutboundLinks } from '@/features/ecommerce/outboundLinks'
import { normaliseOutboundLinks } from '@/features/ecommerce/outboundShared'
import { adminRequestRefusal } from '@/features/forms/origin'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** GET: the link settings (shop-wide cloak switch and per-product overrides). Needs product read access. */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) return json({ error: 'Unauthorised' }, 401)
  if (!(context.isAdmin || context.can('products', 'read'))) return json({ error: 'Forbidden' }, 403)
  return json(await readOutboundLinks())
}

/**
 * POST { cloak: boolean } sets the shop-wide switch (admin only).
 * POST { product: <id>, cloak?: boolean | null, disclosure?: string } sets one product's override (null or blank clears it; needs product update access).
 */
export async function POST(request: Request): Promise<Response> {
  const refusal = adminRequestRefusal(request)
  if (refusal) return json({ error: refusal }, 403)
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) return json({ error: 'Unauthorised' }, 401)
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Invalid request.' }, 400)
  const current = await readOutboundLinks()
  if (body.product === undefined) {
    if (!context.isAdmin) return json({ error: 'Only an admin can change the shop-wide setting.' }, 403)
    if (typeof body.cloak !== 'boolean') return json({ error: 'cloak must be true or false.' }, 400)
    return json(await saveOutboundLinks({ ...current, cloak: body.cloak }))
  }
  if (!(context.isAdmin || context.can('products', 'update'))) return json({ error: 'Forbidden' }, 403)
  const id = Number(body.product)
  if (!Number.isInteger(id) || id < 1) return json({ error: 'Bad product.' }, 400)
  const next = normaliseOutboundLinks({ ...current, products: { ...current.products, [String(id)]: { cloak: typeof body.cloak === 'boolean' ? body.cloak : undefined, disclosure: typeof body.disclosure === 'string' ? body.disclosure : '' } } })
  return json(await saveOutboundLinks(next))
}
