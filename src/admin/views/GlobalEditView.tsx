import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { notFound, redirect } from 'next/navigation'
import { getAdminContext, hasAdminPanelAccess, getGlobalConfig } from '@/admin/auth'
import { sanitizeFieldsForClient } from '@/admin/fields/shared'
import { globalSettingsPath } from '@/admin/settingsRedirect'
import { readFeatureFlags } from '@/components/admin/shared/resolveEntities'
import { isGlobalEnabled } from '@/features/registry'
import { EditForm } from './EditForm'

/** Generic edit view for any global - a global always exists (the reference engine creates it lazily on first read), so there is no create/blank branch here, unlike EditView. */
export async function GlobalEditView({ globalSlug }: { globalSlug: string }) {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  // Header and footer are templates now; the old global screens send you to the Templates hub.
  if (globalSlug === 'header' || globalSlug === 'footer') {
    redirect(adminHref('/templates', await getAdminRoot()))
  }

  const global = getGlobalConfig(context.engine, globalSlug)
  if (!global) notFound()
  if (!context.permissions.globals?.[globalSlug]?.read) {
    return <p>You don&apos;t have access to {globalSlug}.</p>
  }

  // The form lives on a settings tab now. A switched-off feature is hidden there, so it keeps this page.
  const tab = globalSettingsPath(globalSlug, context.isAdmin)
  if (tab && isGlobalEnabled(globalSlug, await readFeatureFlags(context.engine))) redirect(adminHref(tab, await getAdminRoot()))

  const doc = await context.engine.findGlobal({ slug: globalSlug, user: context.user })
  const label = typeof global.label === 'string' ? global.label : globalSlug

  return (
    <div className="global-edit">
      <h1>{label}</h1>
      <EditForm doc={doc} fields={sanitizeFieldsForClient(global.fields)} globalSlug={globalSlug} />
    </div>
  )
}

export default GlobalEditView
