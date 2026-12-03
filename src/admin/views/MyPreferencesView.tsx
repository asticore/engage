import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { resolvePermittedNavGroups } from '@/components/admin/nav/resolveNavGroups'
import { applyNavLayout } from '@/features/adminNav/navLayout'
import { readNavLayout } from '@/features/adminNav/store'
import { applyDockLayout } from '@/features/editorDock/dockLayout'
import { readDockLayout } from '@/features/editorDock/store'
import { MyPreferencesClient } from '@/admin/ui/MyPreferencesClient'

/**
 * Settings > My preferences: personal settings for whoever is signed in (interface language,
 * theme, replay the tour). Open to every user with admin panel access; it only ever reads and
 * writes the signed-in person's own user record.
 */
export async function MyPreferencesView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  const ui = await getAdminUi()
  const user = context.user as { id?: number | string; adminLanguage?: string | null; displayName?: string | null; photo?: number | string | { id?: number | string; url?: string | null } | null } | null
  let photoUrl: string | null = null
  const photoRef = user?.photo
  if (photoRef && typeof photoRef === 'object') photoUrl = photoRef.url ?? null
  else if (photoRef !== null && photoRef !== undefined && photoRef !== '') {
    const media = await context.engine.findByID({ collection: 'media', id: photoRef as number, depth: 0, overrideAccess: true }).catch((): null => null)
    photoUrl = (media as { url?: string | null } | null)?.url ?? null
  }

  const permitted = await resolvePermittedNavGroups({
    engine: context.engine,
    i18n: context.i18n,
    permissions: context.permissions,
    visibleEntities: context.visibleEntities,
    user: context.user,
  })
  const layout = await readNavLayout(context.engine, context.user)
  const sidebar = applyNavLayout(permitted, layout, true).map((group) => ({
    label: group.label,
    entities: group.entities.map((entity) => ({ slug: entity.slug, label: entity.label, hidden: entity.hidden })),
  }))

  const dockLayout = await readDockLayout(context.engine, context.user)
  const editorTabs = applyDockLayout(['elements', 'settings', 'navigator', 'history'], dockLayout, true)

  return (
    <div className="list-view">
      <div className="list-header">
        <h1>{ui.t('profile.title')}</h1>
      </div>
      <p>{ui.t('profile.description')}</p>
      <MyPreferencesClient adminLanguage={user?.adminLanguage} displayName={user?.displayName} photoUrl={photoUrl} editorTabs={editorTabs} sidebar={sidebar} userId={user?.id} />
    </div>
  )
}

export default MyPreferencesView
