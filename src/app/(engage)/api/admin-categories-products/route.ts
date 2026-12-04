import { NextResponse } from 'next/server'
import { getAdminSessionUser, hasAdminPanelAccess, isAdminUser } from '@/admin/auth'
import { getEngine } from '@/lib/engine'
import { getFeatureFlags } from '@/utilities/features'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * GET: the products the category links picker offers (the same list the Categories screen used to get on load).
 * Empty when the shop is off. Admins only.
 */
export async function GET(): Promise<Response> {
  try {
    // The session lookup alone: no per-collection access checks are needed to tell an admin from anyone else.
    const user = await getAdminSessionUser()
    if (!user || !hasAdminPanelAccess(user)) return NextResponse.json({ error: 'unauthorised' }, { status: 401, headers: NO_STORE })
    if (!isAdminUser(user)) return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: NO_STORE })
    const flags = await getFeatureFlags().catch(() => ({}) as Record<string, boolean>)
    if (!flags.ecommerce) return NextResponse.json({ products: [] }, { headers: NO_STORE })
    const engine = await getEngine()
    const found = (await engine.find({ collection: 'products', limit: 500, depth: 0, sort: 'title', overrideAccess: true }).catch((): null => null)) as { docs: { id: number; title?: string }[] } | null
    const products = (found?.docs ?? []).map((p) => ({ id: p.id, title: String(p.title ?? p.id) }))
    return NextResponse.json({ products }, { headers: NO_STORE })
  } catch (error) {
    console.error('admin-categories-products GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE })
  }
}
