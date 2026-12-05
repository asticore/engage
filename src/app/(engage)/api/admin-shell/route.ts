import { NextResponse } from 'next/server'

import { buildAdminContext, getAdminSessionUser, hasAdminPanelAccess } from '@/admin/auth'
import { buildAdminUi } from '@/admin/i18n/serverUi'
import { flagsFromSettings } from '@/components/admin/shared/resolveEntities'
import { resolvePermittedNavGroups } from '@/components/admin/nav/resolveNavGroups'
import { applyNavLayout } from '@/features/adminNav/navLayout'
import { readNavLayout } from '@/features/adminNav/store'
import { FIND_REPLACE_COLLECTIONS } from '@/features/editScreens/findReplace'
import { AUDIT_COLLECTIONS } from '@/features/seo/audit'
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
    // One session lookup, shared with everything below: React's per-request cache does not apply in a route
    // handler, so each helper that looked the person up again would repeat it. Signed-out people stop here.
    const sessionUser = await getAdminSessionUser()
    if (!sessionUser || !hasAdminPanelAccess(sessionUser)) return NextResponse.json({ error: 'unauthorised' }, { status: 401, headers: NO_STORE })
    const context = await buildAdminContext(sessionUser)
    const { engine, user } = context
    if (!user) return NextResponse.json({ error: 'unauthorised' }, { status: 401, headers: NO_STORE })

    // The site settings are read once and give both the feature switches and the site name.
    const [adminRoot, navLayout, siteSettings, ui] = await Promise.all([
      getAdminRoot(),
      readNavLayout(engine, user),
      engine.findGlobal({ slug: 'site-settings', depth: 0 }).catch((): null => null),
      buildAdminUi(user),
    ])
    const permittedGroups = await resolvePermittedNavGroups({
      engine,
      i18n: context.i18n,
      permissions: context.permissions,
      visibleEntities: context.visibleEntities,
      user,
      flags: flagsFromSettings(siteSettings as { features?: unknown } | null),
      ui,
    })
    const flags = flagsFromSettings(siteSettings as { features?: unknown } | null)
    const canUpdate = context.can as unknown as (resource: string, action: string) => boolean
    const findReplaceLabels: Record<string, string> = { pages: 'Pages', posts: 'Blog', products: 'Products', events: 'Events' }
    const findReplacePlaces = FIND_REPLACE_COLLECTIONS.filter((key) => context.isAdmin || canUpdate(key, 'update')).map((key) => ({ key, label: findReplaceLabels[key] ?? key }))
    // SEO audit: the audited places this role may read (anyone who can read one may open it).
    const seoAuditPlaces = AUDIT_COLLECTIONS.filter((key) => context.isAdmin || canUpdate(key, 'read'))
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
        locale: ui.locale,
        dir: ui.dir,
        groups,
        screens: {
          cacheTools: context.isAdmin || context.can('settings:speed-settings', 'update'),
          // Find and replace: the places this role may change (null = may not open the screen).
          findReplace: findReplacePlaces.length ? findReplacePlaces : null,
          // Categories and Email testing are admin-only.
          categories: context.isAdmin ? { shopEnabled: Boolean(flags.ecommerce), blogEnabled: Boolean(flags.blog) } : null,
          emailTesting: context.isAdmin,
          siteHealth: context.isAdmin,
          seoAudit: seoAuditPlaces.length ? seoAuditPlaces : null,
        },
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error('admin-shell GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE })
  }
}
