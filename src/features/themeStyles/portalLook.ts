/**
 * The customer portal's own look, separate from the website theme. It is stored like a domain's theme overrides
 * (features/themeStyles/domainStore.ts) under a reserved name that is not a host. Anything left blank follows the
 * website. Pure: builds the CSS that is added after the theme on portal pages only.
 */
import { sanitizeColourValue } from './sanitize'
import { sanitizeThemeOverrides, type ThemeOverrides } from './inherit'

/** The row name in eg_theme_domain_overrides. Domains have a dot, so it cannot be one. */
export const PORTAL_LOOK_KEY = 'portal'

/** Older variable names the portal styles read, by theme colour. A saved theme maps them already; an unsaved one does not. */
const COLOUR_ALIASES: Record<string, string> = { primary: '--color-ink', accent: '--color-gold', background: '--color-cream', border: '--color-line' }

/** A plain colour, or '' for a blank or a link to another theme colour (`@primary`). */
const plain = (value: string | undefined): string => {
  const clean = value ? sanitizeColourValue(value) : ''
  return clean.startsWith('@') ? '' : clean
}

export function buildPortalLookCss(input: ThemeOverrides, fonts: { heading?: string; body?: string } = {}): string {
  const look = sanitizeThemeOverrides(input)
  const root: string[] = []
  const dark: string[] = []
  for (const [id, colour] of Object.entries(look.colours)) {
    const value = plain(colour.value)
    const darkValue = plain(colour.darkValue)
    if (value) root.push(`--eg-c-${id}:${value};`)
    if (value && Object.hasOwn(COLOUR_ALIASES, id)) root.push(`${COLOUR_ALIASES[id]}:var(--eg-c-${id});`)
    if (darkValue) dark.push(`--eg-c-${id}:${darkValue};`)
  }
  if (fonts.heading) root.push(`--font-display:${fonts.heading};`)
  if (fonts.body) root.push(`--font-body:${fonts.body};`)
  const parts = [
    root.length ? `:root{${root.join('')}}` : '',
    dark.length ? `[data-theme="dark"]{${dark.join('')}}` : '',
    fonts.body ? `:where(body){font-family:${fonts.body}}` : '',
    fonts.heading ? `:where(h1,h2,h3,h4,h5,h6){font-family:${fonts.heading}}` : '',
    look.buttonRadius !== null ? `html main .btn.btn.btn{border-radius:${look.buttonRadius}px}` : '',
    look.fieldRadius !== null
      ? `html main .engage-form{--eg-radius:${look.fieldRadius}px}\nhtml main :is(input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]),select,textarea){border-radius:${look.fieldRadius}px}`
      : '',
  ]
  return parts.filter(Boolean).join('\n').replace(/</g, '')
}
