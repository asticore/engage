import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { brandFromStored } from '@/features/email/designRender'
import { loadEmailColours } from '@/features/email/themeColours'
import { loadSmsSettings } from '@/features/email/connectionLoad'
import { resolveTwilio } from '@/features/sms/twilio'
import { readAutomations } from '@/features/emailAutomations/store'
import { EmailAutomationsClient } from './email-automations/EmailAutomationsClient.nossr'

/**
 * Server wrapper for /admin/email-templates. Admins only. Loads the saved emails and texts, the brand look
 * the builder wraps every email in, and whether a text provider is connected.
 */
export async function EmailTemplatesView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>You do not have access to automated emails.</p>

  const engine = context.engine as unknown as { findGlobal: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null> }
  const brandDoc = (await engine.findGlobal({ slug: 'email-brand', depth: 1, user: context.user }).catch((): null => null)) ?? null
  const brand = brandFromStored(brandDoc, await loadEmailColours())
  const sms = await loadSmsSettings(context.engine as unknown as Parameters<typeof loadSmsSettings>[0]).catch((): null => null)
  const smsConnected = Boolean(resolveTwilio(sms).config)
  const initial = await readAutomations()

  return <EmailAutomationsClient initial={initial} brand={brand} smsConnected={smsConnected} />
}
