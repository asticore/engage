import { hslToHex } from '@/features/themeStyles/styleCards'
import type { ThemeStyles } from '@/features/themeStyles/types'

import { BUILT_IN_EMAIL_COLOURS, cleanColor, type EmailColours } from './design/brand'

/**
 * The email colours that come from Theming. Emails need plain #rrggbb, so the theme's
 * light values are used and rgb() or hsl() is converted.
 */

const hexByte = (value: number): string => Math.min(255, Math.max(0, Math.round(value))).toString(16).padStart(2, '0')

/** A theme colour as #rrggbb, or '' when it has no plain equivalent (see-through, or not a colour). */
export const themeColourToHex = (value: string): string => {
  const hex = cleanColor(value, '')
  if (hex) return hex
  const match = /^(rgb|hsl)a?\(([^)]*)\)$/i.exec(value.trim())
  if (!match) return ''
  const parts = match[2].split(/[\s,/]+/).filter(Boolean)
  const numbers = parts.map((part) => parseFloat(part))
  if (parts.length < 3 || parts.length > 4 || numbers.some((number) => !Number.isFinite(number))) return ''
  if (parts.length === 4 && (parts[3].endsWith('%') ? numbers[3] / 100 : numbers[3]) < 1) return ''
  if (match[1].toLowerCase() === 'hsl') return hslToHex(numbers[0], numbers[1], numbers[2])
  return `#${[0, 1, 2].map((i) => hexByte(parts[i].endsWith('%') ? numbers[i] * 2.55 : numbers[i])).join('')}`
}

/** Accent for buttons and links, Text for the words, Background behind the email and Surface for the panel. */
export const emailColoursFromTheme = (styles: Pick<ThemeStyles, 'colours'>): EmailColours => {
  const pick = (id: string, fallback: string): string => themeColourToHex(styles.colours.find((colour) => colour.id === id)?.value ?? '') || fallback
  return {
    accent: pick('accent', BUILT_IN_EMAIL_COLOURS.accent),
    textColor: pick('text', BUILT_IN_EMAIL_COLOURS.textColor),
    background: pick('background', BUILT_IN_EMAIL_COLOURS.background),
    contentBackground: pick('surface', BUILT_IN_EMAIL_COLOURS.contentBackground),
  }
}

/** The saved theme's email colours, or the built-in ones when no theme is saved. Never throws, so an email always goes out. */
export const loadEmailColours = async (): Promise<EmailColours> => {
  try {
    const { loadThemeStyles } = await import('@/features/themeStyles/store')
    const { styles, saved } = await loadThemeStyles()
    return saved ? emailColoursFromTheme(styles) : BUILT_IN_EMAIL_COLOURS
  } catch {
    return BUILT_IN_EMAIL_COLOURS
  }
}
