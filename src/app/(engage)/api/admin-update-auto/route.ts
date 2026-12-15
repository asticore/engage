import { getCloudflareContext } from '@opennextjs/cloudflare'
import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { readAutoSettings, readLastAuto, saveAutoSettings } from '@/features/updates/autoUpdate'
import { isLeanInstall } from '@/features/updates/oneClick'

export const dynamic = 'force-dynamic'

async function guard(): Promise<{ db: D1Database } | Response> {
  const ctx = await getAdminContext()
  if (!hasAdminPanelAccess(ctx.user)) return NextResponse.json({ ok: false, message: 'Unauthorised' }, { status: 401 })
  if (!ctx.isAdmin) return NextResponse.json({ ok: false, message: 'Forbidden' }, { status: 403 })
  const { env } = await getCloudflareContext({ async: true })
  if (!env.D1) return NextResponse.json({ ok: false, message: 'No database.' }, { status: 503 })
  return { db: env.D1 }
}

const answer = async (db: D1Database) => ({
  ok: true,
  available: isLeanInstall(process.env.ENGAGE_INSTALL),
  settings: await readAutoSettings(db),
  last: await readLastAuto(db),
})

/** GET /api/admin-update-auto: the automatic update settings and what the last run did. Super admins only. */
export async function GET(): Promise<Response> {
  const g = await guard()
  if (g instanceof Response) return g
  return NextResponse.json(await answer(g.db), { headers: { 'Cache-Control': 'no-store' } })
}

/** POST /api/admin-update-auto: save `{ enabled?, delayDays?, onlySmall? }`. */
export async function POST(request: Request): Promise<Response> {
  const refusal = adminRequestRefusal(request)
  if (refusal) return NextResponse.json({ ok: false, message: refusal }, { status: 403 })
  const g = await guard()
  if (g instanceof Response) return g
  const body = (await request.json().catch((): Record<string, unknown> => ({}))) as { enabled?: unknown; delayDays?: unknown; onlySmall?: unknown }
  await saveAutoSettings(g.db, {
    ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
    ...(typeof body.delayDays === 'number' ? { delayDays: body.delayDays } : {}),
    ...(typeof body.onlySmall === 'boolean' ? { onlySmall: body.onlySmall } : {}),
  })
  return NextResponse.json(await answer(g.db), { headers: { 'Cache-Control': 'no-store' } })
}
