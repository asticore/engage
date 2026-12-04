import { getAdminRoot } from '@/features/security/settings'
import { adminLabel } from '@/features/uiStrings'
import type { Engine, TypedUser } from '@/engine'
import { can, type Resource } from '@/features/roles/permissions'
import { getAdminUi, type AdminUiServer } from '@/admin/i18n/serverUi'
import { readFeatureFlags, resolveEntityGroups, type ResolveArgs } from '@/components/admin/shared/resolveEntities'
import type { FeatureFlags } from '@/features/registry'

import type { ResolvedNavGroup } from './AdminNavClient'

/**
 * Every group and item this person may see, in the default order, with names in the admin language.
 * Shared by the sidebar and the My preferences > Sidebar editor so both list the same permitted items.
 */
export async function resolvePermittedNavGroups(args: {
  engine: Engine
  i18n: ResolveArgs['i18n']
  permissions?: ResolveArgs['permissions']
  visibleEntities: ResolveArgs['visibleEntities']
  user?: TypedUser | null
  /** Already known (a route handler, where per-request caching does not apply): skips the repeat reads. */
  flags?: FeatureFlags
  ui?: AdminUiServer
}): Promise<ResolvedNavGroup[]> {
  const { engine, i18n, permissions, visibleEntities, user } = args
  if (!engine?.config) return []
  const adminRoute = await getAdminRoot()
  const flags = args.flags ?? (await readFeatureFlags(engine))
  const isAdmin = Boolean((user as { roles?: string[] } | null)?.roles?.includes('admin'))
  const canFn = (resource: string, action: 'read' | 'create' | 'update' | 'delete'): boolean =>
    can(user as unknown as { roles?: string[] }, resource as Resource, action)

  const resolvedGroups = resolveEntityGroups({ adminRoute, engine, flags, i18n, permissions, visibleEntities, isAdmin, can: canFn })
  const ui = args.ui ?? (await getAdminUi())
  return resolvedGroups.map((group) => ({
    ...group,
    entities: group.entities.map((entity) => ({
      ...entity,
      label: entity.type === 'globals' ? adminLabel('global', entity.slug, entity.label, ui) : adminLabel('collection', entity.slug, entity.label, ui),
    })),
  }))
}
