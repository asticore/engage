import { getAdminRoot } from '@/features/security/settings'
import React from 'react'
import { Logout } from '@/engine/ui'
import { NavToggler } from '@/admin/ui/NavToggler'
import { MyPreferencesLink } from '@/admin/ui/MyPreferencesLink'
import { StreakSlot } from '@/admin/ui/StreakSlot'
import { TourHelpButton } from '@/admin/ui/TourHelpButton'
import { FeedbackButton } from '@/admin/ui/FeedbackButton'
import { UpdateNotice } from '@/admin/ui/UpdateNotice.nossr'
import pkg from '../../../../package.json'
import { AdminSiteSwitcher } from '@/features/domains/admin/AdminSiteSwitcher'
import { ALL_SITES, resolveAdminSite } from '@/features/domains/adminSite'
import { formatAdminURL } from '@/engine/shared'
import type { Engine, TypedUser } from '@/engine'
import { can, type Resource } from '@/features/roles/permissions'


import {
  AdminNavClient,
  AdminNavDashboardLink,
  AdminNavHamburger,
  AdminNavShell,
  type ResolvedNavGroup,
} from './AdminNavClient'
import { resolvePermittedNavGroups } from './resolveNavGroups'
import { applyNavLayout } from '@/features/adminNav/navLayout'
import { readNavLayout } from '@/features/adminNav/store'
import { CommandPalette, CommandPaletteButton } from '@/components/admin/nav/CommandPalette'
import { adminCollectionPath } from '@/admin/adminPaths'
import { SettingsRefresh } from '@/components/admin/shared/SettingsRefresh'
import { PointsCounter } from '@/features/rewards/ui/PointsCounter'

const baseClass = 'nav'

// The CMS engine hands nav components a wide set of server props; these are
// the ones this nav actually reads. Typed loosely on purpose so a minor engine
// bump that adds props doesn't break the build.
type I18nLike = { language?: string; t: (key: string) => string }

type AdminNavProps = {
  i18n: I18nLike
  engine: Engine
  permissions?: {
    collections?: Record<string, { read?: boolean } | undefined>
    globals?: Record<string, { read?: boolean } | undefined>
  }
  req?: {
    engine: Engine
    user?: { collection: string; id: number | string } | null
  }
  visibleEntities: {
    collections: string[]
    globals: string[]
  }
  user?: TypedUser | null
  /** Shown in the brand row at the top of the sidebar. */
  siteName?: string
  /** The person's points total. The counter shows only when this is set. */
  points?: number | null
}

export const AdminNav: React.FC<AdminNavProps> = async (props) => {
  const { i18n, engine, permissions, req, visibleEntities, user, siteName, points } = props

  if (!engine?.config) return null

  const adminRoute = await getAdminRoot()
  const isAdmin = Boolean((user as { roles?: string[] } | null)?.roles?.includes('admin'))
  const canFn = (resource: string, action: 'read' | 'create' | 'update' | 'delete'): boolean => {
    return can(user as unknown as { roles?: string[] }, resource as Resource, action)
  }

  // Which entities exist, are permitted and are switched on is decided in one place, shared with the dashboard
  // and the My preferences sidebar editor. The person's own order and hidden items are applied on top, here on
  // the server, so there is no flash.
  const permittedGroups = await resolvePermittedNavGroups({ engine, i18n, permissions, visibleEntities, user })
  const navLayout = await readNavLayout(engine, user ?? null)
  const groups: ResolvedNavGroup[] = applyNavLayout(permittedGroups, navLayout, false).map((group) => ({
    label: group.label,
    entities: group.entities.map(({ hidden: _hidden, ...entity }) => entity),
  }))

  // The site switcher and the photo do not depend on each other, so they load together. The Translations badge count
  // reads every translatable document, so the menu fetches it after the page has loaded (/api/admin-translation-badge).
  const showTranslationBadge = canFn('translations', 'read')
  const [siteState, photoUrl] = await Promise.all([
    // The site switcher lists only the sites this account may use. It is shown when there are two or more.
    user ? resolveAdminSite(engine, user as never) : Promise.resolve(null as Awaited<ReturnType<typeof resolveAdminSite>> | null),
    // Own display name and photo show in the sidebar instead of the email address.
    (async (): Promise<string | null> => {
      const photoRef = (user as { photo?: number | string | { url?: string | null } | null } | null)?.photo
      if (photoRef && typeof photoRef === 'object') return photoRef.url ?? null
      if (photoRef === null || photoRef === undefined || photoRef === '') return null
      const media = await engine.findByID({ collection: 'media', id: photoRef as number, depth: 0, overrideAccess: true }).catch((): null => null)
      return (media as { url?: string | null } | null)?.url ?? null
    })(),
  ])
  const switcherSites = (siteState?.visible.sites ?? []).map((site) => ({ host: site.host, label: site.label }))

  return (
    <AdminNavShell>
      <SettingsRefresh />
      <CommandPalette
        groups={groups}
        create={{
          page: canFn('pages', 'create') ? `${adminCollectionPath('pages', adminRoute)}/create` : undefined,
          post: canFn('posts', 'create') ? `${adminCollectionPath('posts', adminRoute)}/create` : undefined,
          product: canFn('products', 'create') ? `${adminCollectionPath('products', adminRoute)}/create` : undefined,
        }}
        sites={switcherSites}
        isAdmin={isAdmin}
      />
      <nav className={`${baseClass}__wrap`} id="admin-nav">
        <div className={`${baseClass}__brand`}>
          <span className={`${baseClass}__brand-name`}>{siteName}</span>
          <NavToggler />
        </div>
        {siteState && switcherSites.length > 1 ? (
          <AdminSiteSwitcher
            current={siteState.host ?? (siteState.visible.unrestricted ? ALL_SITES : null)}
            sites={switcherSites}
            unrestricted={siteState.visible.unrestricted}
          />
        ) : null}
        <AdminNavDashboardLink href={formatAdminURL({ adminRoute, path: '' })} />
        <CommandPaletteButton />
        <AdminNavClient groups={groups} translationBadge={showTranslationBadge} />
        <div className={`${baseClass}__controls`}>
          <div className={`${baseClass}__rewards`}>
            <StreakSlot user={user} />
            {points != null ? <PointsCounter id="nav" total={points} /> : null}
          </div>
          <MyPreferencesLink name={(user as { displayName?: string | null } | null)?.displayName} photoUrl={photoUrl} />
          <TourHelpButton />
          {isAdmin ? <FeedbackButton version={pkg.version} /> : null}
          {isAdmin ? <UpdateNotice /> : null}
          <Logout />
        </div>
      </nav>
      <div className={`${baseClass}__header`}>
        <div className={`${baseClass}__header-content`}>
          <AdminNavHamburger />
        </div>
      </div>
    </AdminNavShell>
  )
}

export default AdminNav