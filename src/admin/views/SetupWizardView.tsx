import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { flowOf, readSetup } from '@/features/setup/wizardStore'
import { stepsFor } from '@/features/setup/wizard'
import { readFeatureFlags } from '@/components/admin/shared/resolveEntities'
import { getEngine } from '@/lib/engine'
import type { FeatureFlags } from '@/features/registry'
import { SetupWizardClient } from './SetupWizardClient.nossr'

/**
 * Server wrapper for /admin/setup. Administrators only. The install wizard is one-time: once it is
 * finished this page redirects to the dashboard for good. `?site=<host>` runs the same flow to add another website.
 */
export async function SetupWizardView(props: { searchParams?: Record<string, unknown> }) {
  const context = await getAdminContext()
  const root = await getAdminRoot()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', root))
  if (!context.isAdmin) redirect(adminHref('', root))

  const site = String(props.searchParams?.site ?? '').toLowerCase()
  const scope = /^[a-z0-9.-]{1,120}$/.test(site) ? site : 'install'
  const row = await readSetup(scope).catch((): null => null)
  if (row?.status === 'complete') redirect(adminHref('', root))

  const currentFlags = await getEngine().then((engine) => readFeatureFlags(engine)).catch((): Partial<FeatureFlags> => ({}))
  const user = context.user as { id: number | string; email?: string }
  return (
    <SetupWizardClient
      scope={scope}
      steps={[...stepsFor(flowOf(scope))]}
      initialState={row?.state ?? {}}
      userId={user.id}
      email={user.email ?? ''}
      dashboardHref={adminHref('', root)}
      currentFlags={currentFlags}
    />
  )
}
