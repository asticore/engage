import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { BUILT_IN_FONTS, sanitizeInstalledFonts } from '@/features/fonts/installed'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { loadDomainOverrides } from '@/features/themeStyles/domainStore'
import { PORTAL_LOOK_KEY } from '@/features/themeStyles/portalLook'
import { loadThemeStyles } from '@/features/themeStyles/store'

import { PortalLookClient, type PortalFont } from './PortalLookClient'

/** /admin/portal-look, shown inside Settings > Design > Customer portal: colours, fonts and corners for the portal only. Admins only. */
export async function PortalLookView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) redirect(adminHref('', await getAdminRoot()))

  const [{ styles }, look, settings] = await Promise.all([
    loadThemeStyles(),
    loadDomainOverrides(PORTAL_LOOK_KEY),
    context.engine.findGlobal({ slug: 'site-settings', depth: 0, user: context.user }).catch((): null => null),
  ])
  const builtInIds = new Set(BUILT_IN_FONTS.map((font) => font.value))
  const installed: PortalFont[] = sanitizeInstalledFonts((settings as { theme?: { customFonts?: unknown } } | null)?.theme?.customFonts)
    .filter((font) => !builtInIds.has(font.id))
    .map((font) => ({ id: font.id, label: font.family }))
  // An older built-in face is offered only where it is already picked, as in the site font pickers.
  const choices = (role: 'heading' | 'body', current: string): PortalFont[] => [
    ...BUILT_IN_FONTS.filter((font) => (font.role === role || font.role === 'both') && (!font.legacy || font.value === current)).map((font) => ({ id: font.value, label: font.label })),
    ...installed,
  ]

  return (
    <PortalLookClient
      colours={styles.colours.filter((colour) => colour.system)}
      headingFonts={choices('heading', look.headingFont)}
      bodyFonts={choices('body', look.bodyFont)}
      initial={look}
    />
  )
}
