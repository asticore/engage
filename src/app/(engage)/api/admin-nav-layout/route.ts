import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { sanitizeNavLayout } from '@/features/adminNav/navLayout'
import { saveNavLayout } from '@/features/adminNav/store'

export const dynamic = 'force-dynamic'

/**
 * POST: save the signed-in person's own sidebar layout. Body: { groups, items, hidden } (an empty layout resets it).
 * It only stores order and hidden ids for this person; what they may see is still decided by their permissions
 * when the sidebar is built, so an id they cannot open does nothing.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user || !hasAdminPanelAccess(context.user)) return NextResponse.json({ error: 'unauthorised' }, { status: 401 })
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }
    const layout = sanitizeNavLayout(body)
    await saveNavLayout(context.engine, context.user, layout)
    return NextResponse.json({ ok: true, layout }, { status: 200 })
  } catch (error) {
    console.error('admin-nav-layout POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
