import { redirect } from 'next/navigation'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'

import { RewardsSettingsClient } from './RewardsSettingsClient.nossr'

/** Server wrapper for Settings, System, Rewards tab. Admins only. */
export async function RewardsSettingsView() {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  return <RewardsSettingsClient />
}
