import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'
import { rewardsOn } from '@/features/rewards/gate'
import { eventsAfter, totalPoints, type RewardsD1 } from '@/features/rewards/store'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** GET ?after=<id>: the points total and the events recorded after that id, for the person signed in. Empty when rewards are off for them. */
export async function GET(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !(await rewardsOn(context.user as LockUser))) return json({ on: false })
  const raw = new URL(request.url).searchParams.get('after') ?? '0'
  const after = /^\d+$/.test(raw) ? Number(raw) : NaN
  if (!Number.isSafeInteger(after)) return json({ error: 'after must be a whole number, 0 or more.' }, 400)
  const d1 = (await resolveD1Binding()) as unknown as RewardsD1
  const userId = Number((context.user as { id?: unknown }).id)
  const [total, awards] = await Promise.all([totalPoints(d1, userId), eventsAfter(d1, userId, after)])
  return json({ on: true, total, awards })
}
