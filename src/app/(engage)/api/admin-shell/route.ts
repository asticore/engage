import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { resolvePermittedNavGroups } from '@/components/admin/nav/resolveNavGroups'
import { applyNavLayout } from '@/features/adminNav/navLayout'
import { readNavLayout } from '@/features/adminNav/store'
import { siteNameOf } from '@/features/brand/siteName'
import { getAdminRoot } from '@/features/security/settings'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * GET: everything the static admin pages (`/admin-static/*`) need to draw the sidebar and decide what this
 * person may open: the permitted menu groups in their own order, their name and photo, the site name and which
 * static screens they may use. Data only, no HTML. Signed-out people get 401 and the static page sends them
 * to the sign-in screen.
 */
export async function GET(): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user || !hasAdminPanelAccess(context.user)) return NextResponse.json({ error: 'unauthorised' }, { status: 401, headers: NO_STORE })
    const { engine, user } = context

    const [adminRoot, permittedGroups, navLayout, siteSettings] = await Promise.all([
      getAdminRoot(),
      resolvePermittedNavGroups({ engine, i18n: context.i18n, permissions: context.permissions, visibleEntities: context.visibleEntities, user }),
      readNavLayout(engine, user),
      engine.findGlobal({ slug: 'site-settings', depth: 0 }).catch((): null => null),
    ])
    const groups = applyNavLayout(permittedGroups, navLayout, false).map((group) => ({
      label: group.label,
      entities: group.entities.map(({ hidden: _hidden, ...entity }) => entity),
    }))

    const photoRef = (user as { photo?: number | string | { url?: string | null } | null }).photo
    let photoUrl: string | null = null
    if (photoRef && typeof photoRef === 'object') photoUrl = photoRef.url ?? null
    else if (photoRef !== null && photoRef !== undefined && photoRef !== '') {
      const media = await engine.findByID({ collection: 'media', id: photoRef as number, depth: 0, overrideAccess: true }).catch((): null => null)
      photoUrl = (media as { url?: string | null } | null)?.url ?? null
    }

    return NextResponse.json(
      {
        adminRoot,
        siteName: siteNameOf(siteSettings as { siteName?: string | null } | null),
        displayName: (user as { displayName?: string | null }).displayName ?? null,
        photoUrl,
        isAdmin: context.isAdmin,
        groups,
        screens: { cacheTools: context.isAdmin || context.can('settings:speed-settings', 'update') },
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error('admin-shell GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE })
  }
}
