import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { AutomationsPanel } from '@/features/automations/ui/AutomationsPanel.nossr'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'

/** /admin/automations, shown inside Settings > Automations. Admin only: an automation acts with its owner's rights. */
export async function AutomationsView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>Only an admin can set up automations.</p>
  return <AutomationsPanel />
}

export default AutomationsView
