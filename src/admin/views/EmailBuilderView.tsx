import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { brandFromStored } from '@/features/email/designRender'
import { loadEmailColours } from '@/features/email/themeColours'
import { readAutomations, readParts } from '@/features/emailAutomations/store'
import { blankAutomation } from '@/features/emailAutomations/model'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { EmailBuilderClient } from './email-builder/EmailBuilderClient.nossr'

/** Server wrapper for /admin/email-builder?id=<automated email id>. Admins only. */
export async function EmailBuilderView({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>You do not have access to the email builder.</p>

  const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value)
  const partId = first(searchParams?.part)
  const parts = await readParts()
  const engine = context.engine as unknown as { findGlobal: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null> }
  const brandDoc = (await engine.findGlobal({ slug: 'email-brand', depth: 1, user: context.user }).catch((): null => null)) ?? null
  const brand = brandFromStored(brandDoc, await loadEmailColours())
  if (partId) {
    const part = parts.find((p) => p.id === partId)
    if (!part) return <p>That saved header or footer was not found. <AdminLink path="/templates?view=email">Back to Templates</AdminLink></p>
    const stand: ReturnType<typeof blankAutomation> = { ...blankAutomation('email'), id: part.id, name: part.name, subject: '', blocks: part.blocks }
    return <EmailBuilderClient item={stand} brand={brand} partKind={part.kind} />
  }
  const id = first(searchParams?.id)
  const item = id ? (await readAutomations()).find((a) => a.id === id) : undefined
  if (!item || item.channel !== 'email') {
    return (
      <p>
        That automated email was not found, or it is a text message. <AdminLink path="/settings/marketing#email-designer">Back to Automated emails</AdminLink>
      </p>
    )
  }
  return <EmailBuilderClient item={item} brand={brand} parts={parts} />
}
