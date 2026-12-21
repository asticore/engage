import { redirect } from 'next/navigation'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'

import { AiWritingClient } from './AiWritingClient.nossr'

/** Server wrapper for Settings, Integrations, AI writing rules. Admins only. */
export async function AiWritingView() {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  return <AiWritingClient />
}
