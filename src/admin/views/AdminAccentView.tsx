import { redirect } from 'next/navigation'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'

import { AdminAccentClient } from './AdminAccentClient.nossr'

/** Server wrapper for Settings, Design, Theme tab, Admin colour. Admins only. */
export async function AdminAccentView() {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  return <AdminAccentClient />
}
