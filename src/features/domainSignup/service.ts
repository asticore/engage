import { decideGrant, rolesAfterGrant, type DomainRule, type GrantableRole } from './core'

/**
 * Applies the domain rules to one account right after its email was proven.
 * Never throws: a failure here must not break email verification, it only means no automatic grant.
 */

export type GrantDeps = {
  listRules(): Promise<DomainRule[]>
  getUser(id: number): Promise<{ id: number; email: string; roles: string[] } | null>
  setRoles(id: number, roles: string[]): Promise<void>
  /** Creates a free membership in the tier when the user has none. Returns false when it was skipped. */
  addMembership(userId: number, tierSlug: string): Promise<boolean>
  record(action: 'domain-signup.granted' | 'domain-signup.held', userId: number, email: string, detail: string): Promise<void>
}

export type GrantOutcome = { applied: 'granted' | 'held' | 'none'; role?: GrantableRole; domain?: string }

export async function applyDomainGrant(deps: GrantDeps, userId: number): Promise<GrantOutcome> {
  try {
    const rules = await deps.listRules()
    if (rules.length === 0) return { applied: 'none' }
    const user = await deps.getUser(userId)
    if (!user) return { applied: 'none' }
    // This runs only from the verification link, so the address is verified by construction.
    const decision = decideGrant({ email: user.email, emailVerified: true, currentRoles: user.roles }, rules)
    if (decision.action === 'none') return { applied: 'none' }
    const { rule } = decision
    if (decision.action === 'hold') {
      await deps.record('domain-signup.held', user.id, user.email, `${rule.domain} -> ${rule.role}: waiting for an admin`)
      return { applied: 'held', role: rule.role, domain: rule.domain }
    }
    // Re-read just before writing so a role an admin gave a moment ago is never overwritten.
    const fresh = await deps.getUser(userId)
    if (!fresh || fresh.roles.some((r) => r !== 'customer')) return { applied: 'none' }
    await deps.setRoles(user.id, rolesAfterGrant(fresh.roles, rule.role))
    let membership = ''
    if (rule.role === 'customer' && rule.tierSlug) {
      membership = (await deps.addMembership(user.id, rule.tierSlug).catch((): boolean => false)) ? `, membership ${rule.tierSlug}` : ''
    }
    await deps.record('domain-signup.granted', user.id, user.email, `${rule.domain} -> ${rule.role}${membership}`)
    return { applied: 'granted', role: rule.role, domain: rule.domain }
  } catch {
    return { applied: 'none' }
  }
}
