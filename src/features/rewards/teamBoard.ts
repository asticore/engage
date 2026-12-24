/**
 * The weekly team board on Home: who published or improved the most since Monday. Off until the site owner turns it on
 * in Settings > System > Rewards. Server only. Rules: docs/agent-reference.md section 7.
 */

import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'

import { siteToday } from './breaks'
import { readRewardsSettings, rewardsOn } from './gate'
import type { RewardAction } from './rewardActions'
import { rewardsAllowed, type RewardsSettings } from './settings'
import { REWARD_EVENTS } from './store'
import { weekOf } from './streak'

/** The only actions the board counts. Automations, replies and sales are not publishing or improving. */
const PUBLISHED: readonly RewardAction[] = ['page.publish', 'post.publish', 'product.add', 'content.bulk']
const IMPROVED: readonly RewardAction[] = ['page.update', 'post.update', 'seo.fix', 'alt.fix', 'link.fix']

const ROWS_MAX = 10

export type BoardPerson = { id: number; name: string; published: number; improved: number }
/** People with the same total share a place. */
export type BoardRow = BoardPerson & { place: number }

/** Most first, at most ten. People who did nothing this week are left out, never listed with a zero. */
export function rankBoard(people: BoardPerson[]): BoardRow[] {
  const total = (p: BoardPerson): number => p.published + p.improved
  const active = people.filter((p) => total(p) > 0).sort((a, b) => total(b) - total(a) || a.name.localeCompare(b.name) || a.id - b.id)
  return active.slice(0, ROWS_MAX).map((p) => ({ ...p, place: active.findIndex((other) => total(other) === total(p)) + 1 }))
}

type PersonRow = { id: number; email: string | null; name: string | null; roles: string; custom_role_id: number | null; custom_slug: string | null }

/** Everyone the game layer is on for: their role takes part and they have not switched it off for themselves. */
async function takingPart(db: D1Database, settings: RewardsSettings): Promise<{ id: number; name: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT u.id, u.email, u.display_name AS name, u.custom_role_id, c.slug AS custom_slug,
         (SELECT json_group_array(r.value) FROM eg_users_roles r WHERE r.parent_id = u.id) AS roles
       FROM eg_users u LEFT JOIN eg_roles c ON c.id = u.custom_role_id
       WHERE (u.custom_role_id IS NOT NULL OR EXISTS (SELECT 1 FROM eg_users_roles r WHERE r.parent_id = u.id AND r.value IN ('admin', 'editor', 'viewer')))
         AND NOT EXISTS (SELECT 1 FROM eg_engage_meta m WHERE m.key = 'rewards_off:' || u.id AND m.value = '1')`,
    )
    .bind()
    .all<PersonRow>()
  return (results ?? []).flatMap((row) => {
    const user = { id: Number(row.id), roles: JSON.parse(row.roles) as string[], customRole: row.custom_role_id, customRoleSlug: row.custom_slug ?? undefined }
    if (!rewardsAllowed(settings, user as LockUser)) return []
    return [{ id: user.id, name: row.name?.trim() || row.email?.split('@')[0] || `#${user.id}` }]
  })
}

/** This week's board for the signed-in person. Null when it is off, when they do not take part, or when nobody else does. */
export async function loadTeamBoard(user: LockUser): Promise<BoardRow[] | null> {
  try {
    const settings = await readRewardsSettings()
    if (!settings.board || !(await rewardsOn(user))) return null
    const db = await resolveD1Binding()
    const people = await takingPart(db, settings)
    if (people.length < 2) return null
    // Events worth 0 points went over the daily cap, so they do not lift anyone up the board either.
    const { results } = await db
      .prepare(
        `SELECT user_id AS id, SUM(action IN (SELECT value FROM json_each(?2))) AS published, SUM(action IN (SELECT value FROM json_each(?3))) AS improved
         FROM ${REWARD_EVENTS} WHERE user_id IN (SELECT value FROM json_each(?4)) AND day >= ?1 AND points > 0 GROUP BY user_id`,
      )
      .bind(weekOf(await siteToday()), JSON.stringify(PUBLISHED), JSON.stringify(IMPROVED), JSON.stringify(people.map((p) => p.id)))
      .all<{ id: number; published: number; improved: number }>()
    const counts = new Map((results ?? []).map((row) => [Number(row.id), row]))
    return rankBoard(people.map((p) => ({ ...p, published: Number(counts.get(p.id)?.published ?? 0), improved: Number(counts.get(p.id)?.improved ?? 0) })))
  } catch (error) {
    console.error('Could not read the team board:', error)
    return null
  }
}
