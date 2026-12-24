/** Rewards (points, streaks, badges) on/off rules. Pure: no database. Rules: docs/agent-reference.md section 7. */

import { roleSlugsOfSession, type LockUser } from '@/features/roles/locks'

export type RewardsSettings = {
  on: boolean
  roles: string[]
  /** The weekly team board on Home. Off until the owner turns it on. */
  board: boolean
}

export const DEFAULT_REWARDS_SETTINGS: RewardsSettings = { on: true, roles: ['admin', 'editor'], board: false }

const BUILT_IN = ['admin', 'editor', 'viewer']
const ROLES_MAX = 100

/** Reads the stored JSON or a request body. Null when it is not a usable setting. Customers can never be on the list. */
export function cleanRewardsSettings(value: unknown): RewardsSettings | null {
  let raw = value
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return null
    }
  }
  const v = (raw ?? {}) as { on?: unknown; roles?: unknown; board?: unknown }
  if (typeof v.on !== 'boolean' || !Array.isArray(v.roles)) return null
  const roles = v.roles.filter((r): r is string => typeof r === 'string' && /^[\w-]{1,80}$/.test(r) && r !== 'customer')
  return { on: v.on, roles: [...new Set(roles)].slice(0, ROLES_MAX), board: v.board === true }
}

/**
 * Switch, then role. A custom role decides for the person who has it, so a new one stays off until the owner turns it
 * on, even when the person also holds a built-in role. Admins go by the admin role only.
 */
export function rewardsAllowed(settings: RewardsSettings, user: LockUser): boolean {
  if (!settings.on || !user) return false
  const held = roleSlugsOfSession(user)
  if (held.includes('admin')) return settings.roles.includes('admin')
  if ((user as { customRole?: unknown }).customRole && !user.customRoleSlug) return false
  const deciding = user.customRoleSlug ? [user.customRoleSlug] : held.filter((role) => BUILT_IN.includes(role))
  return deciding.some((role) => settings.roles.includes(role))
}
