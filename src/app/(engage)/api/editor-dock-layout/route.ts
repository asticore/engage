import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { sanitizeDockLayout } from '@/features/editorDock/dockLayout'
import { readDockLayout, saveDockLayout } from '@/features/editorDock/store'

export const dynamic = 'force-dynamic'

/** GET: the signed-in person's own visual editor dock layout ({ order, hidden }). */
export async function GET(): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user || !hasAdminPanelAccess(context.user)) return NextResponse.json({ error: 'unauthorised' }, { status: 401 })
    const layout = await readDockLayout(context.engine, context.user)
    return NextResponse.json({ layout }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('editor-dock-layout GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST: save the signed-in person's own dock layout. Body: { order, hidden } (an empty layout resets it).
 * It stores tab order and hidden ids for this person only. Only Navigator and History can be hidden.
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
    const layout = sanitizeDockLayout(body)
    await saveDockLayout(context.engine, context.user, layout)
    return NextResponse.json({ ok: true, layout }, { status: 200 })
  } catch (error) {
    console.error('editor-dock-layout POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
