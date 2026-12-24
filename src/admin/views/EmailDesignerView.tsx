import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { brandSettingsFromStored, designedBlocks, storedLogo } from '@/features/email/designRender'
import { loadEmailColours } from '@/features/email/themeColours'
import { DESIGNABLE_TEMPLATE_KEYS, designField } from '@/features/email/designerSave'
import { EMAIL_TEMPLATE_DEFAULTS } from '@/features/email/templateDefaults'
import { builtInEmailTemplates } from '@/features/email/builtInTemplates'
import { languageKey, wordingFor } from '@/features/email/languageWording'
import { readMultilingualSettingsFromD1 } from '@/features/multilingual/settings'
import { localeLabel } from '@/features/multilingual/locales'
import { EmailDesignerClient } from './email-designer/EmailDesignerClient.nossr'
import { type DesignerTemplate } from './email-designer/EmailDesignerClient'
import { starterBlocks, templateLabel } from './email-designer/designerModel'

type Stored = Record<string, unknown>

const groupOf = (stored: Stored | null, key: string): { subject?: unknown; body?: unknown } | null =>
  (stored?.[key] as { subject?: unknown; body?: unknown } | null | undefined) ?? null

const textOf = (value: unknown, fallback: string): string => (typeof value === 'string' && value.trim() ? value : fallback)

/**
 * Server wrapper for /admin/email-designer. Admins only. Loads the saved
 * wording and designs of every template, plus the brand settings and logo
 * (the logo is read at depth 1 so its address can be shown), and hands them to
 * the client screen.
 */
export async function EmailDesignerView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>You do not have access to the email designer.</p>

  const engine = context.engine as unknown as { findGlobal: (args: Record<string, unknown>) => Promise<Stored | null> }
  const stored = (await engine.findGlobal({ slug: 'email-templates', depth: 0, user: context.user }).catch((): null => null)) ?? null
  const brandDoc = (await engine.findGlobal({ slug: 'email-brand', depth: 1, user: context.user }).catch((): null => null)) ?? null
  const brand = brandSettingsFromStored(brandDoc)
  const colours = await loadEmailColours()
  const logo = storedLogo(brandDoc)

  const baseTemplates: DesignerTemplate[] = DESIGNABLE_TEMPLATE_KEYS.map((key) => {
    const defaults = EMAIL_TEMPLATE_DEFAULTS[key as keyof typeof EMAIL_TEMPLATE_DEFAULTS]
    const group = groupOf(stored, key)
    // A stored design that no longer checks out counts as no design, so the screen never shows broken blocks.
    const design = designedBlocks(stored?.[designField(key)])
    const body = textOf(group?.body, defaults.body)
    return {
      key,
      label: templateLabel(key),
      subject: textOf(group?.subject, defaults.subject),
      defaultSubject: defaults.subject,
      defaultBody: defaults.body,
      hasDesign: design !== null,
      blocks: design ?? starterBlocks(body),
    }
  })

  // One extra entry per email for each other active language: the owner's own version, or the built-in translation to start from.
  const settings = await readMultilingualSettingsFromD1().catch((): null => null)
  const others = settings && settings.enabled ? settings.activeLocales.filter((code) => code !== settings.defaultLocale) : []
  const translated: DesignerTemplate[] = []
  for (const locale of others) {
    const builtIn = await builtInEmailTemplates(locale)
    for (const base of baseTemplates) {
      const key = base.key as keyof typeof EMAIL_TEMPLATE_DEFAULTS
      const own = wordingFor(stored, locale, key)
      translated.push({
        key: languageKey(base.key, locale),
        label: `${base.label} (${localeLabel(locale)})`,
        subject: own?.subject ?? builtIn[key].subject,
        defaultSubject: builtIn[key].subject,
        defaultBody: builtIn[key].body,
        hasDesign: own !== null,
        blocks: own?.blocks ?? starterBlocks(builtIn[key].body),
      })
    }
  }
  const templates = [...baseTemplates, ...translated]

  return <EmailDesignerClient templates={templates} brand={brand} colours={colours} logo={logo} />
}
