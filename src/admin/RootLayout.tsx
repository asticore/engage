/**
 * From-scratch replacement for `the vendor package`'s `RootLayout` +
 * `handleServerFunctions`.
 *
 * Mounted at `src/app/(engage)/layout.tsx` - unmodified, see that file's own
 * header - which is the root layout for the WHOLE `(engage)` route group.
 * That group holds only `admin/` and `api/` (confirmed: `src/app/(engage)`
 * has no other subdirectory - the storefront lives entirely under the
 * sibling `(frontend)` route group with its own separate root layout), and
 * `api/` routes never render a layout at all, so in practice this component
 * only ever renders for a real `/admin/*` navigation - it can safely always
 * call `getAdminContext()` and always render the full `<html>/<body>`
 * document shell the reference engine's own admin `RootLayout` also owns (this
 * route group has no other root layout to supply it).
 *
 * Nav visibility is driven by `context.isAdmin`, not the URL: an anonymous
 * or non-admin visitor - which includes anyone on `/admin/login` itself,
 * since they are by definition not yet signed in as an admin - gets no nav
 * chrome around whatever RootPage renders (the login form fills the whole
 * page); once signed in, every subsequent request has `isAdmin: true` and
 * gets the real sidebar. This sidesteps needing this layout to know the
 * current pathname at all (Next's App Router root layouts aren't handed the
 * page's own dynamic segments), while still matching the one place that
 * genuinely needs no chrome.
 */

import { WritingChecker } from '@/features/writing/WritingChecker'
import type { ReactNode } from 'react'
import { AdminNav } from '@/components/admin/nav/AdminNav'
import { DocumentEventsProvider, NavProvider, ThemeProvider } from '@/admin/context'
import { AdminShell } from '@/admin/ui/AdminShell'
import { AdminTopBar } from '@/admin/ui/AdminTopBar'
import { StreakSlot } from '@/admin/ui/StreakSlot'
import { siteNameOf } from '@/features/brand/siteName'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { SessionWatch } from '@/admin/SessionWatch'
import { AdminProgressBar } from '@/admin/ui/AdminProgressBar'
import { AdminTour } from '@/admin/ui/AdminTour'
import { resolveTourAutoStart } from '@/features/adminTour/preference'
import { THEME_SCRIPT } from '@/admin/context/themeScript'
import { ImpersonationBanner } from '@/features/impersonation/components/ImpersonationBanner'
import { StagingBanner } from '@/admin/components/StagingBanner'
import { AdminUiProvider } from './i18n/AdminUiProvider'
import { ResponsiveTables } from './ui/ResponsiveTables'
import { AppDialogHost } from './components/AppDialog'
import { AdminRouteProvider } from './adminRoute/AdminRouteProvider'
import { getAdminRoot } from '@/features/security/settings'
import { isDefaultAdminEmail } from '@/features/security/defaultAdmin'
import { getAdminUi } from './i18n/serverUi'
import { loadRewardsState } from '@/features/rewards/state'
import { rewardThemeCss } from '@/features/rewards/themes'
import { ToastHost } from '@/admin/ui/ToastHost'
import { MilestoneHost } from '@/features/rewards/ui/MilestoneHost'
import { PointsCounter } from '@/features/rewards/ui/PointsCounter'
import { PointsListener } from '@/features/rewards/ui/PointsListener'

export async function RootLayout({ children }: { children: ReactNode; config?: unknown; importMap?: unknown; serverFunction?: unknown }) {
  const context = await getAdminContext()
  const hasAdminAccess = hasAdminPanelAccess(context.user)
  // The admin's own language (user choice, else browser, else English). Sets <html lang/dir>.
  const ui = await getAdminUi()
  const adminRoot = await getAdminRoot()
  // Points for the counter and its listener, read alongside the rest. Null when the game layer is off for this person.
  const rewardsRead = hasAdminAccess ? loadRewardsState(context.user) : null
  // Walkthrough: starts by itself only for a user with no saved tour preference (once per account).
  // It waits while the start login is still unchanged: security steps come first.
  const startLoginPending = isDefaultAdminEmail((context.user as { email?: unknown } | null)?.email)
  const tourAutoStart = hasAdminAccess && !startLoginPending ? await resolveTourAutoStart(context.engine, context.user) : false

  // The site name for the mobile top bar and the sidebar's brand row.
  const siteName = hasAdminAccess
    ? siteNameOf((await context.engine.findGlobal({ slug: 'site-settings', depth: 0 }).catch((): null => null)) as { siteName?: string | null } | null)
    : ''
  const rewards = await rewardsRead

  return (
    <html lang={ui.locale} dir={ui.dir} suppressHydrationWarning>
      <head>
        {/* Sets data-theme before first paint; see themeScript.ts. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body data-frame={rewards?.frame || undefined}>
        <AdminRouteProvider root={adminRoot}>
        <AdminUiProvider locale={ui.locale} dir={ui.dir} dict={ui.dict}>
        <DocumentEventsProvider>
          <NavProvider>
            <ThemeProvider>
              {hasAdminAccess ? (
                // Stage 12 (full custom rebuild): AdminShell is this admin's own
                // flex layout - the sidebar beside the content - replacing the
                // old TemplateDefaultWrapper, which existed only to trigger
                // the vendor package's own CSS-grid rules. See AdminShell.tsx.
                <>
                  <SessionWatch />
                  <WritingChecker />
                  {/* The person's own palette from the rewards shop. Outranks the owner's accent. */}
                  {rewards?.theme ? <style dangerouslySetInnerHTML={{ __html: rewardThemeCss(rewards.theme) }} /> : null}
                  <AdminProgressBar />
                  {rewards ? <PointsListener total={rewards.total} lastId={rewards.lastId} fly={rewards.celebrate === 'all'} /> : null}
                  <ToastHost>{rewards && rewards.celebrate !== 'off' ? <MilestoneHost waiting={rewards.cheers} /> : null}</ToastHost>
                  <AdminTour autoStart={tourAutoStart} />
                  <AdminShell>
                    <AdminNav i18n={context.i18n} engine={context.engine} permissions={context.permissions} visibleEntities={context.visibleEntities} user={context.user} siteName={siteName} points={rewards?.total ?? null} />
                    <div className="admin-shell__main">
                      {/* Mobile only (CSS): site name + hamburger for the nav drawer. */}
                      <AdminTopBar
                        siteName={siteName}
                        rewards={
                          <>
                            <StreakSlot user={context.user} />
                            {rewards ? <PointsCounter id="topbar" total={rewards.total} /> : null}
                          </>
                        }
                      />
                      {/* Shown on every admin page while signed in as a customer. Renders nothing otherwise. */}
                      <StagingBanner />
                      <ImpersonationBanner />
                      <main className="admin-shell__content">{children}</main>
                      <ResponsiveTables />
                    </div>
                  </AdminShell>
                </>
              ) : (
                <main>{children}</main>
              )}
            </ThemeProvider>
          </NavProvider>
        </DocumentEventsProvider>
        <AppDialogHost />
        </AdminUiProvider>
        </AdminRouteProvider>
      </body>
    </html>
  )
}

/**
 * The reference engine's own React-Server-Action bridge for `the vendor package`'s
 * client components (saving nav preferences, running admin-panel document
 * actions, etc. via a `'use server'` RPC rather than a REST call). Grepped
 * every consumer of `useServerFunctions`/`serverFunction`/
 * `handleServerFunctions` in `src/` directly (excluding this file and the
 * `layout.tsx` that wires it in): none exist - this from-scratch admin's
 * own client components (FieldRenderer/EditForm/ListView/LoginView/AdminNav/
 * Logout/SettingsRefresh) all call the REST API or the engine directly
 * instead, matching this project's own established "reproduce the real wire
 * behavior, not the vendor's internal RPC plumbing" approach. `layout.tsx`
 * still builds and passes a `serverFunction` prop (unmodified, matching this
 * file's own header on why that file is left alone), so this still needs to
 * exist and type-check - it throws rather than silently no-op, so a future
 * client component that DOES start depending on it fails loudly in
 * development instead of a confusing silent no-op in production.
 */
export async function handleServerFunctions(..._args: unknown[]): Promise<never> {
  throw new Error(
    'handleServerFunctions is not implemented - this admin has no client component left that calls it (see this file\'s header). If something new needs it, it needs a real REST/engine-backed implementation, not this stub.',
  )
}
