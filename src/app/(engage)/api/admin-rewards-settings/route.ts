import { NextResponse } from 'next/server'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { readRewardsSettings, saveRewardsSettings } from '@/features/rewards/gate'
import { cleanRewardsSettings } from '@/features/rewards/settings'
import { clientKey, hit } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** GET: the rewards switch, the allowed roles and every role that can be chosen. POST { on, roles, board }: saves them. Admin only. */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  const [settings, roles] = await Promise.all([
    readRewardsSettings(),
    context.engine.find({ collection: 'roles', depth: 0, limit: 100, pagination: false, sort: 'name', overrideAccess: true }),
  ])
  const custom = (roles.docs as { slug?: unknown; name?: unknown }[])
    .map((r) => ({ slug: String(r.slug ?? ''), name: String(r.name ?? '') }))
    .filter((r) => r.slug && !['admin', 'editor', 'viewer', 'customer'].includes(r.slug))
  return json({ settings, roles: [{ slug: 'admin', name: 'Admin' }, { slug: 'editor', name: 'Editor' }, { slug: 'viewer', name: 'Viewer' }, ...custom] })
}

export async function POST(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  if (hit(`admin-rewards-settings:${clientKey(request)}`, 20).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
  const settings = cleanRewardsSettings(await request.json().catch((): null => null))
  if (!settings) return json({ error: 'Send the switch and the roles.' }, 400)
  await saveRewardsSettings(settings)
  return json({ ok: true, settings })
}
