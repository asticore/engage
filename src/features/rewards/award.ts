/**
 * Gives points for finished work. Callers say what was done, after the save has succeeded; the points come from
 * ./actions.ts. The work runs after the response and never throws, so an award cannot slow or fail a save.
 * Call it only from places a person acts in (never for API keys, imports row by row, seeds or migrations).
 */

import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'
import { after } from '@/features/webhooks/after'

import { settleWorkBadges } from './badgeStore'
import { CHEST_SOURCES, openChest } from './chest'
import { PASSIVE_ACTIONS, ruleOf, type RewardAction } from './rewardActions'
import { siteToday } from './breaks'
import { readRewardsSettings, rewardsOn } from './gate'
import { levelAwards, streakAwards } from './milestones'
import { recordReward, totalPoints, type RewardsD1 } from './store'
import { streakNow, type Person } from './streakStore'

export type Award = { action: RewardAction; itemId: string }

const rewardsDb = async (): Promise<RewardsD1> => (await resolveD1Binding()) as unknown as RewardsD1

/** Records the awards for a signed-in person when the game layer is on for them. Throws on a database error. */
export async function giveAwards(user: LockUser, awards: Award[]): Promise<void> {
  if (awards.length === 0 || !user?.id || !(await rewardsOn(user))) return
  const [d1, day] = await Promise.all([rewardsDb(), siteToday()])
  const give = async ({ action, itemId }: Award): Promise<boolean> => {
    const { points, dailyCap, once } = ruleOf(action)
    return (await recordReward(d1, { userId: Number(user.id), action, itemId, points, day, dailyCap, once })).recorded
  }
  let active = false
  let recorded = false
  for (const item of awards) {
    if (!(await give(item))) continue
    recorded = true
    if (!PASSIVE_ACTIONS.includes(item.action)) active = true
    if (CHEST_SOURCES.includes(item.action)) await openChest(d1 as unknown as D1Database, Number(user.id), item.itemId, day)
  }
  if (recorded) for (const item of levelAwards(await totalPoints(d1, Number(user.id)))) await give(item)
  if (awards.some(({ action }) => /^(page|post|automation)\.(publish|update|on)$/.test(action))) await settleWorkBadges(Number(user.id))
  if (!active) return
  const { streak, week } = await streakNow(user as Person)
  for (const item of streakAwards(streak, week)) await give(item)
}

const quietly = (work: () => Promise<void>): void =>
  after(
    work().catch((error: unknown): void => {
      console.error('points could not be recorded', error)
    }),
  )

/** The usual way in: awards for the person who made the request, given after the response. */
export const award = (user: unknown, ...awards: Award[]): void => {
  if (awards.length > 0) quietly(() => giveAwards(user as LockUser, awards))
}

/** An award that has to be worked out first, for example by comparing with a template. */
export const awardWhen = (user: unknown, find: () => Promise<Award[]>): void => {
  quietly(async () => {
    if (await rewardsOn(user as LockUser)) await giveAwards(user as LockUser, await find())
  })
}

type UserEngine = {
  findByID: (args: { collection: 'users'; id: number; depth: number; overrideAccess: boolean }) => Promise<unknown>
}

/** An award for someone who did not make this request, such as the owner of an automation that ran. */
export const awardUser = (engine: unknown, userId: number, ...awards: Award[]): void => {
  quietly(async () => {
    if (!(await readRewardsSettings()).on) return
    const user = await (engine as UserEngine).findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true })
    if (!user) return
    const { attachCustomRole } = await import('@/features/roles/customRoleCache')
    await giveAwards((await attachCustomRole(engine as never, user as never)) as LockUser, awards)
  })
}

/** After an order is paid: when it is the first paid order of the site, every admin gets the first sale award. */
export const awardFirstSale = (orderId: number): void => {
  quietly(async () => {
    if (!(await readRewardsSettings()).on) return
    const d1 = await rewardsDb()
    const paid = await d1.prepare('SELECT id FROM eg_orders WHERE paid_at IS NOT NULL AND id <> ?1 LIMIT 1').bind(orderId).all<{ id: number }>()
    if ((paid.results ?? []).length > 0) return
    const admins = await d1.prepare("SELECT DISTINCT parent_id AS id FROM eg_users_roles WHERE value = 'admin' LIMIT ?1").bind(50).all<{ id: number }>()
    for (const { id } of admins.results ?? []) await giveAwards({ id, roles: ['admin'] } as LockUser, [{ action: 'sale.first', itemId: `orders:${orderId}` }])
  })
}
