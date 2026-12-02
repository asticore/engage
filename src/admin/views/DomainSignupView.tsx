import { redirect } from 'next/navigation'

import { getAdminContext } from '@/admin/auth'
import { DomainSignupPanel } from '@/features/domainSignup/DomainSignupPanel.nossr'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'

/** /admin/security/domain-signup: sign up without an invite when the email is on a listed domain. Admin only. */
export async function DomainSignupView() {
  const context = await getAdminContext()
  if (!context.user) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>Only an admin can manage sign-up by email domain.</p>
  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">Sign-up by email domain</h1>
        <p className="settings-page__description">List the email domains whose people may sign up without an invite and get a set role once they confirm their address.</p>
      </div>
      <DomainSignupPanel />
    </div>
  )
}

export default DomainSignupView
