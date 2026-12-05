import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { getAdminContext } from '@/admin/auth'
import { gatherSiteHealth } from '@/features/health/collect'
import { SiteHealthPage } from './SiteHealthClient'

/**
 * Server wrapper for the Site health screen at /admin/site-health. Admin only.
 * Reads the report directly (the same data the /api/admin-site-health route returns).
 */
export async function SiteHealthView() {
  const context = await getAdminContext()
  if (!context.isAdmin) redirect(adminHref('', await getAdminRoot()))

  const { env } = await getCloudflareContext({ async: true })
  const report = await gatherSiteHealth(context.engine, env.D1, env.R2)
  return <SiteHealthPage report={report} />
}
