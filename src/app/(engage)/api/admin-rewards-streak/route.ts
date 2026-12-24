import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { resolveD1Binding } from '@/cms/db/connect'
import { cheerLevel, setCheerLevel } from '@/features/rewards/cheers'
import { ownRewardsChoice, setOwnRewards } from '@/features/rewards/gate'
import { NUDGE_CHOICES } from '@/features/rewards/nudge'
import { saveNudgeChoice } from '@/features/rewards/nudgeStore'
import { isCelebrateLevel } from '@/features/rewards/milestones'
import { addHoliday, loadStreak, readHolidays, removeHoliday, type Person } from '@/features/rewards/streakStore'
import { clientKey, hit } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function signedIn(): Promise<Person | null> {
  const { user } = await getAdminContext()
  return user?.id && hasAdminPanelAccess(user) ? (user as unknown as Person) : null
}

/** GET: the signed-in person's own streak, or null when points and streaks are off for them. */
export async function GET(): Promise<Response> {
  const user = await signedIn()
  if (!user) return json({ error: 'Unauthorised' }, 401)
  return json({ streak: await loadStreak(user) })
}

/** POST { on }, { celebrate: 'all' | 'milestones' | 'off' }, { addHoliday: { from, to } }, { removeHoliday: from } or { nudge }: changes the signed-in person's own setting only. */
export async function POST(request: Request): Promise<Response> {
  const user = await signedIn()
  if (!user) return json({ error: 'Unauthorised' }, 401)
  if (hit(`admin-rewards-streak:${clientKey(request)}`, 30).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
  const choice = await ownRewardsChoice(user)
  if (!choice) return json({ error: 'Points and streaks are off for your account.' }, 403)

  const body = ((await request.json().catch((): null => null)) ?? {}) as { on?: unknown; celebrate?: unknown; addHoliday?: unknown; removeHoliday?: unknown; nudge?: unknown }
  const db = await resolveD1Binding()
  if (typeof body.on === 'boolean') {
    await setOwnRewards(user.id, body.on)
    return json({ on: body.on, celebrate: await cheerLevel(db, user.id), holidays: await readHolidays(user.id) })
  }
  if (isCelebrateLevel(body.celebrate)) {
    await setCheerLevel(db, user.id, body.celebrate)
    return json({ on: choice.on, celebrate: body.celebrate, holidays: await readHolidays(user.id) })
  }
  const nudge = NUDGE_CHOICES.find((option) => option === body.nudge)
  if (nudge) {
    await saveNudgeChoice(db, user.id, nudge)
    return json({ nudge })
  }
  const holidays =
    body.addHoliday ? await addHoliday(user, body.addHoliday)
    : typeof body.removeHoliday === 'string' ? await removeHoliday(user, body.removeHoliday)
    : null
  return holidays ? json({ on: choice.on, celebrate: await cheerLevel(db, user.id), holidays }) : json({ error: 'Send a switch or a holiday from today on, at most 60 days long.' }, 400)
}
