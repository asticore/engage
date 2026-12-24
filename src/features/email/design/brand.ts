/**
 * The brand settings every designed email is wrapped in: logo, colours, font,
 * footer. Pure: no engine, so the renderer and the admin preview share it.
 *
 * Only web-safe fonts are offered, because an email client may not have anything else.
 */

export const EMAIL_FONT_OPTIONS = [
  { value: 'arial', label: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  { value: 'georgia', label: 'Georgia', css: "Georgia, 'Times New Roman', Times, serif" },
  { value: 'verdana', label: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
  { value: 'tahoma', label: 'Tahoma', css: 'Tahoma, Geneva, sans-serif' },
  { value: 'trebuchet', label: 'Trebuchet', css: "'Trebuchet MS', Helvetica, sans-serif" },
  { value: 'courier', label: 'Courier New', css: "'Courier New', Courier, monospace" },
] as const

export type EmailFontKey = (typeof EMAIL_FONT_OPTIONS)[number]['value']

export type EmailBrand = {
  /** When off, emails keep their old plain layout. Turned on in Email design. */
  enabled: boolean
  /** Absolute http or https address of the logo. Blank shows no logo. */
  logoUrl: string
  /** Logo width in pixels, 40 to 400. */
  logoWidth: number
  /** Hex colour for buttons and links, such as #1a5c4f. */
  accent: string
  /** Hex colour for body text. */
  textColor: string
  /** Hex colour behind the whole email. */
  background: string
  /** Hex colour of the central panel. */
  contentBackground: string
  fontStack: EmailFontKey
  /** Corner radius of buttons in pixels, 0 to 30. */
  buttonRadius: number
  /** Shown at the foot of every designed email. */
  footerText: string
  /** Postal address shown at the foot, useful for marketing email. */
  address: string
}

export const DEFAULT_EMAIL_BRAND: EmailBrand = {
  enabled: false,
  logoUrl: '',
  logoWidth: 160,
  accent: '#1a5c4f',
  textColor: '#222222',
  background: '#f4f4f4',
  contentBackground: '#ffffff',
  fontStack: 'arial',
  buttonRadius: 4,
  footerText: '',
  address: '',
}

/** The four colours that follow Theming until the site owner picks their own. */
export type EmailColours = Pick<EmailBrand, 'accent' | 'textColor' | 'background' | 'contentBackground'>
export const EMAIL_COLOUR_KEYS = ['accent', 'textColor', 'background', 'contentBackground'] as const satisfies readonly (keyof EmailColours)[]

/** Blank stands for "use the theme colour". Pass to brandFrom to read what is stored without filling it in. */
export const FOLLOW_THEME: EmailColours = { accent: '', textColor: '', background: '', contentBackground: '' }

/** The built-in email colours, used until a theme is saved. */
export const BUILT_IN_EMAIL_COLOURS: EmailColours = {
  accent: DEFAULT_EMAIL_BRAND.accent,
  textColor: DEFAULT_EMAIL_BRAND.textColor,
  background: DEFAULT_EMAIL_BRAND.background,
  contentBackground: DEFAULT_EMAIL_BRAND.contentBackground,
}

/**
 * Before the colours followed the theme, saving any brand setting also stored the four built-in colours.
 * A record still holding exactly those four was never given its own colours, so they read as blank.
 */
export const dropUntouchedColours = <T>(doc: T): T => {
  if (!doc || typeof doc !== 'object') return doc
  const source = doc as Record<string, unknown>
  const untouched = EMAIL_COLOUR_KEYS.every((key) => cleanColor(source[key], '') === BUILT_IN_EMAIL_COLOURS[key])
  return untouched ? { ...doc, ...FOLLOW_THEME } : doc
}

export const fontCss = (key: EmailFontKey): string =>
  (EMAIL_FONT_OPTIONS.find((option) => option.value === key) ?? EMAIL_FONT_OPTIONS[0]).css

const HEX = /^#[0-9a-f]{6}$/i
const HEX_SHORT = /^#[0-9a-f]{3}$/i

/** A hex colour, with the # sign. Returns the fallback when the value is not one. */
export const cleanColor = (value: unknown, fallback: string): string => {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (HEX.test(trimmed)) return trimmed.toLowerCase()
  if (HEX_SHORT.test(trimmed)) {
    const [, r, g, b] = trimmed.toLowerCase().split('') as [string, string, string, string]
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return fallback
}

export const isHexColor = (value: unknown): value is string => typeof value === 'string' && (HEX.test(value) || HEX_SHORT.test(value))

const clampInt = (value: unknown, min: number, max: number, fallback: number): number => {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

const cleanText = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, max) : '')

/**
 * Brand settings from stored or submitted data. Anything wrong is replaced by
 * the default, so a bad value can never break an email. A blank colour takes the
 * one in `colours`: the theme's (themeColours.ts), or the built-in ones.
 */
export const brandFrom = (raw: unknown, colours: EmailColours = BUILT_IN_EMAIL_COLOURS): EmailBrand => {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const d = DEFAULT_EMAIL_BRAND
  const font = EMAIL_FONT_OPTIONS.find((option) => option.value === source.fontStack)
  const logo = cleanText(source.logoUrl, 2048)
  return {
    enabled: source.enabled === true,
    logoUrl: /^https?:\/\//i.test(logo) ? logo : '',
    logoWidth: clampInt(source.logoWidth, 40, 400, d.logoWidth),
    accent: cleanColor(source.accent, colours.accent),
    textColor: cleanColor(source.textColor, colours.textColor),
    background: cleanColor(source.background, colours.background),
    contentBackground: cleanColor(source.contentBackground, colours.contentBackground),
    fontStack: font ? font.value : d.fontStack,
    buttonRadius: clampInt(source.buttonRadius, 0, 30, d.buttonRadius),
    footerText: cleanText(source.footerText, 500),
    address: cleanText(source.address, 300),
  }
}

/** WCAG relative luminance of a #rrggbb colour. Anything that is not six hex digits counts as mid grey. */
const luminance = (hex: string): number => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return 0.2
  const channel = (i: number) => {
    const v = parseInt(m[1].slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
}

export const contrastRatio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The colour of small print on a background: grey, or the text colour where grey is too faint to read (a dark theme). */
export const mutedOn = (background: string, textColor: string): string => (contrastRatio('#666666', background) >= 4.5 ? '#666666' : textColor)
