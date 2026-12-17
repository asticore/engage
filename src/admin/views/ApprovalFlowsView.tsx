import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getAdminContext } from '@/admin/auth'
import { comingSoonState } from '@/features/saas/availability'
import { loadApprovalFlowData } from './approvalFlowData'
import { ApprovalFlowsClient } from './ApprovalFlowsClient.nossr'

/** Server wrapper for /admin/security/approval-flows. Admins only. */
export async function ApprovalFlowsView() {
  const context = await getAdminContext()
  if (!context.isAdmin) redirect(adminHref('/login', await getAdminRoot()))
  const data = await loadApprovalFlowData(context)
  return <ApprovalFlowsClient {...data} canEdit={context.isAdmin} leaverCover={comingSoonState('approvalLeaverCover')} />
}
