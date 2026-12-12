import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'

import { getAdminContext } from '@/admin/auth'
import { MemberBulkPanel } from '@/features/members/MemberBulkPanel.nossr'
import { getFeatureFlags } from '@/utilities/features'

/** /admin/member-bulk: filter and sort memberships, bulk set tier or status, and import members from a CSV. Admin only. */
export async function MemberBulkView() {
  const context = await getAdminContext()
  if (!context.user) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>Only an admin can change memberships in bulk.</p>
  if (!(await getFeatureFlags()).members) return <p>Switch Members on in Site Settings, under Features, to use this page.</p>
  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">Bulk members</h1>
        <p className="settings-page__description">Filter and sort memberships, move many to a tier or status at once, or upload a CSV of members. You see the plan before an import saves.</p>
      </div>
      <MemberBulkPanel />
    </div>
  )
}

export default MemberBulkView
