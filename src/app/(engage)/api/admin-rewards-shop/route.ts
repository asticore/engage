import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'
import { rewardsOn } from '@/features/rewards/gate'
import { buyItem, wearItem } from '@/features/rewards/shop'
import { clientKey, hit } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** POST { buy: itemId } or { wear: { kind, name } }: changes the signed-in person's own record only. */
export async function POST(request: Request): Promise<Response> {
  const { user } = await getAdminContext()
  if (!user?.id || !hasAdminPanelAccess(user)) return json({ error: 'Unauthorised' }, 401)
  if (!(await rewardsOn(user as LockUser))) return json({ error: 'Points and streaks are off for your account.' }, 403)
  if (hit(`admin-rewards-shop:${clientKey(request)}`, 30).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)

  const body = ((await request.json().catch((): null => null)) ?? {}) as { buy?: unknown; wear?: { kind?: unknown; name?: unknown } }
  const db = await resolveD1Binding()
  const { kind, name } = body.wear ?? {}
  const inventory =
    typeof body.buy === 'string' ? await buyItem(db, Number(user.id), body.buy)
    : (kind === 'theme' || kind === 'frame') && typeof name === 'string' ? await wearItem(db, Number(user.id), kind, name)
    : null
  return inventory ? json({ inventory }) : json({ error: 'That item cannot be bought or worn.' }, 400)
}
