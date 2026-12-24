import { buildBuiltInFontCss } from '@/features/fonts/builtIn'
import { buildFontCss, remoteStylesheetUrls, resolveThemeFont } from '@/features/fonts/css'
import { sanitizeInstalledFonts } from '@/features/fonts/installed'
import { readSelfHostBuiltInFonts } from '@/features/fonts/selfHost'
import { BODY_FONT_VARS, HEADING_FONT_VARS } from '@/features/fonts/siteFontVars'
import type { InstalledFont } from '@/features/fonts/types'
import { getSiteSnapshot } from '@/features/speed/siteSnapshot'

import { loadDomainOverrides } from './domainStore'
import { isEmptyOverrides } from './inherit'
import { buildPortalLookCss, PORTAL_LOOK_KEY } from './portalLook'

/**
 * The portal's own look (Settings > Design > Customer portal), as a style tag that exists only while a portal page is
 * shown. It sits in the portal layouts, not the site layout, because the site layout is kept when a visitor moves
 * between the website and the portal without a page load. Renders nothing when the portal follows the website.
 */
export async function PortalLook() {
  const look = await loadDomainOverrides(PORTAL_LOOK_KEY)
  if (isEmptyOverrides(look)) return null

  let fontCss = ''
  let stylesheets: string[] = []
  const stacks: { heading?: string; body?: string } = {}
  if (look.headingFont || look.bodyFont) {
    const [{ settings }, selfHost] = await Promise.all([getSiteSnapshot(), readSelfHostBuiltInFonts()])
    const customFonts = sanitizeInstalledFonts((settings?.theme as { customFonts?: unknown } | null | undefined)?.customFonts)
    const installed: InstalledFont[] = []
    const builtIn: string[] = []
    const pick = (value: string, vars: Record<string, string>): string | undefined => {
      // A font that was removed since falls back to the website font.
      if (!value || (!Object.hasOwn(vars, value) && !customFonts.some((font) => font.id === value))) return undefined
      const font = resolveThemeFont(value, vars, 'opensans', customFonts)
      if (!font.installed) builtIn.push(value)
      else if (!installed.some((other) => other.id === value)) installed.push(font.installed)
      return font.stack
    }
    stacks.heading = pick(look.headingFont, HEADING_FONT_VARS)
    stacks.body = pick(look.bodyFont, BODY_FONT_VARS)
    fontCss = [builtIn.length ? buildBuiltInFontCss(builtIn, { selfHost }) : '', buildFontCss(installed)].filter(Boolean).join('\n')
    stylesheets = remoteStylesheetUrls(installed)
  }

  const css = [fontCss, buildPortalLookCss(look, stacks)].filter(Boolean).join('\n')
  return (
    <>
      {stylesheets.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <style id="eg-portal-look" dangerouslySetInnerHTML={{ __html: css }} />
    </>
  )
}
