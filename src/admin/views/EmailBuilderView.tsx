import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { brandFromStored } from '@/features/email/designRender'
import { readAutomations } from '@/features/emailAutomations/store'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { EmailBuilderClient } from './email-builder/EmailBuilderClient.nossr'

/** Server wrapper for /admin/email-builder?id=<automated email id>. Admins only. */
export async function EmailBuilderView({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>You do not have access to the email builder.</p>

  const raw = searchParams?.id
  const id = Array.isArray(raw) ? raw[0] : raw
  const item = id ? (await readAutomations()).find((a) => a.id === id) : undefined
  if (!item || item.channel !== 'email') {
    return (
      <p>
        That automated email was not found, or it is a text message. <AdminLink path="/settings/marketing#email-designer">Back to Automated emails</AdminLink>
      </p>
    )
  }
  const engine = context.engine as unknown as { findGlobal: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null> }
  const brandDoc = (await engine.findGlobal({ slug: 'email-brand', depth: 1, user: context.user }).catch((): null => null)) ?? null
  return <EmailBuilderClient item={item} brand={brandFromStored(brandDoc)} />
}
