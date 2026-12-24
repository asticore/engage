import { NextResponse } from 'next/server'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { clientKey, hit } from '@/features/security/rateLimit'
import { readAdminAccentView, saveAdminAccentPick } from '@/features/themeStyles/adminAccentStore'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * GET: the saved admin accent, the colours the owner can pick and whether light and dark use the pick. Admin only.
 * POST { id }: saves the pick ('' = default). The id must be one of the offered colours. Admin only.
 */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  return json(await readAdminAccentView())
}

export async function POST(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  if (hit(`admin-accent:${clientKey(request)}`, 20).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
  const body = (await request.json().catch((): null => null)) as { id?: unknown } | null
  if (typeof body?.id !== 'string') return json({ error: 'Send the colour id as text.' }, 400)
  const view = await saveAdminAccentPick(body.id)
  if (!view) return json({ error: 'Pick a colour from the list.' }, 400)
  return json({ ok: true, ...view })
}
