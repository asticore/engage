import type { Engine } from '@/engine'

import { applyDomainGrant, type GrantDeps, type GrantOutcome } from './service'

/** Real wiring for `applyDomainGrant`: the D1 rules table, the users collection and the audit log. */
export async function applyDomainGrantFor(engine: Engine, userId: number | string): Promise<GrantOutcome> {
  try {
    const [{ rawD1 }, store, { recordAuthEvent }] = await Promise.all([
      import('@/features/ecommerce/server/db'),
      import('./store'),
      import('@/features/security/authAudit'),
    ])
    const d1 = (await rawD1()) as never as import('./store').D1
    const deps: GrantDeps = {
      listRules: () => store.listRulesSafe(d1),
      getUser: async (id) => {
        const user = (await engine.findByID({ collection: 'users', id, depth: 0, overrideAccess: true }).catch((): null => null)) as { id: number; email?: string; roles?: unknown } | null
        if (!user || typeof user.email !== 'string') return null
        return { id: Number(user.id), email: user.email, roles: Array.isArray(user.roles) ? user.roles.map(String) : [] }
      },
      setRoles: async (id, roles) => {
        await engine.update({ collection: 'users', id, data: { roles }, overrideAccess: true })
      },
      addMembership: async (id, slug) => {
        const { findTierBySlug } = await import('@/features/members/entitlement')
        const { MEMBERSHIPS_SLUG } = await import('@/features/members/slugs')
        const tier = await findTierBySlug(engine as never, slug)
        // Only a free, active tier: a domain rule must never hand out a paid membership for nothing.
        if (!tier || tier.active === false || (typeof tier.price === 'number' ? tier.price : 0) > 0) return false
        const existing = await engine.find({ collection: MEMBERSHIPS_SLUG, where: { user: { equals: id } }, limit: 1, depth: 0, overrideAccess: true })
        if (existing.docs.length > 0) return false
        await engine.create({ collection: MEMBERSHIPS_SLUG, data: { user: id, tier: tier.id, status: 'active', startedAt: new Date().toISOString() }, overrideAccess: true })
        return true
      },
      record: (action, id, email, detail) => recordAuthEvent(engine, { action, actorId: id, actorEmail: email, detail }),
    }
    return await applyDomainGrant(deps, Number(userId))
  } catch {
    return { applied: 'none' }
  }
}
