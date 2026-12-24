/**
 * The admin accent picked from the owner's brand colour (Settings > Design > Theme). Pure: no I/O, so the
 * layout, the save route and the tests share one answer.
 *
 * A theme uses the pick only when it passes the contrast check there; a theme that fails emits nothing and keeps
 * the built-in navy (light) or cyan (dark) from custom.css. Only hex colours pass. The CSS is built from the parsed
 * numbers, never from the raw text, so nothing typed by the owner reaches the stylesheet unchecked.
 */
import { contrastRatio, parseHex } from '@/admin/views/themeStyles/editorLogic'

import type { ThemeColour } from './types'

type Theme = 'light' | 'dark'
type RGB = [number, number, number]

/** The surfaces the admin draws the accent on, from src/app/(engage)/custom.css: light base-0 and base-50, dark navy-50 and navy-0. */
const SURFACES: Record<Theme, { surface: string; ground: string }> = {
  light: { surface: '#ffffff', ground: '#f5f3f5' },
  dark: { surface: '#1a2a31', ground: '#131f24' },
}

/** The 12% accent tint the admin puts over a card (buttons, chips, selected rows). */
const TINT = 0.12
const MIN_RATIO = 4.5
const TEXT_ON_ACCENT = ['#ffffff', '#0f0f14'] as const

const rgbOf = (hex: string): RGB => parseHex(hex) ?? [0, 0, 0]

const toHex = (rgb: RGB): string => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`

type Resolved = { accent: string; contrast: string }

/** The pick for one theme, or null when the colour is not hex or fails any check in that theme. */
function resolveFor(hex: string, theme: Theme): Resolved | null {
  const accentRgb = parseHex(hex)
  if (!accentRgb) return null
  const accent = toHex(accentRgb)
  const { surface, ground } = SURFACES[theme]
  const surfaceRgb = rgbOf(surface)
  const tint = toHex(surfaceRgb.map((c, i) => c * (1 - TINT) + accentRgb[i] * TINT) as RGB)
  for (const background of [surface, ground, tint]) {
    if ((contrastRatio(accent, background) ?? 0) < MIN_RATIO) return null
  }
  const best = TEXT_ON_ACCENT.map((text) => ({ text, ratio: contrastRatio(text, accent) ?? 0 })).reduce((a, b) => (b.ratio > a.ratio ? b : a))
  if (best.ratio < MIN_RATIO) return null
  return { accent, contrast: best.text }
}

/** Light uses colour.value; dark uses colour.darkValue, or colour.value when that is empty. */
export function adminAccentFor(colour: ThemeColour | null, theme: Theme): Resolved | null {
  if (!colour) return null
  return resolveFor(theme === 'dark' ? colour.darkValue || colour.value : colour.value, theme)
}

/** Whether light and dark each use the pick (true) or fall back to the built-in colour (false). */
export function adminAccentCheck(colour: ThemeColour | null): { light: boolean; dark: boolean } {
  return { light: adminAccentFor(colour, 'light') !== null, dark: adminAccentFor(colour, 'dark') !== null }
}

/**
 * The colours the owner can pick: primary, secondary and accent first, then every custom colour, in list order.
 * `text`, `background` and the status colours are not offered.
 */
export function adminAccentOptions(colours: readonly ThemeColour[]): ThemeColour[] {
  const named = ['primary', 'secondary', 'accent']
  const system = named.map((id) => colours.find((c) => c.id === id)).filter((c): c is ThemeColour => Boolean(c))
  return [...system, ...colours.filter((c) => !c.system)]
}

/**
 * CSS for the passing themes, or '' when neither passes. Selectors have specificity (0,3,0), above custom.css's
 * [data-theme='dark'] (0,1,0) and :root:not([data-theme='light']) (0,2,0). A light pick cannot reach a dark page:
 * its rules match only a light attribute, or no attribute while the OS is not dark.
 */
export function adminAccentCss(colour: ThemeColour | null): string {
  const light = adminAccentFor(colour, 'light')
  const dark = adminAccentFor(colour, 'dark')
  const out: string[] = []
  if (light) {
    const vars = `--ac-accent:${light.accent};--ac-accent-contrast:${light.contrast};`
    out.push(`:root:root[data-theme='light']{${vars}}`)
    out.push(`@media not (prefers-color-scheme: dark){:root:root:not([data-theme]){${vars}}}`)
  }
  if (dark) {
    const vars = `--ac-accent:${dark.accent};--ac-accent-contrast:${dark.contrast};`
    out.push(`:root:root[data-theme='dark']{${vars}}`)
    out.push(`@media (prefers-color-scheme: dark){:root:root:not([data-theme='light']){${vars}}}`)
  }
  return out.join('\n')
}
