import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { AUDIT_COLLECTIONS, type AuditCollection } from '@/features/seo/audit'
import { currentSiteStatus } from '@/features/site/visibility'
import { SeoAuditClient } from './SeoAuditClient.nossr'

/**
 * Server wrapper for the SEO audit at /admin/seo-audit. Anyone who can read at
 * least one of the audited places may open it; the rows returned by the API
 * are limited to the same places.
 */
export async function SeoAuditView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  const can = context.can as unknown as (resource: string, action: string) => boolean
  const allowed: AuditCollection[] = AUDIT_COLLECTIONS.filter((collection) => context.isAdmin || can(collection, 'read'))
  if (allowed.length === 0) redirect(adminHref('', await getAdminRoot()))

  const status = await currentSiteStatus()
  return (
    <>
      {status.hidden && (
        <p role="status" style={{ padding: '0.5rem 16px', background: '#ffe8cc', color: '#5a2d00', border: '1px solid #e08a00', borderRadius: 6 }}>
          <strong>Site is hidden from search engines.</strong> {status.summary} These results do not reflect what search engines will see after launch.
        </p>
      )}
      <SeoAuditClient collections={allowed} />
    </>
  )
}
