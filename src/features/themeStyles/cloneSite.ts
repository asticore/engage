/**
 * Clone a theme from a website (Task 14, 33e). Reads a page's HTML and CSS text and proposes colours, fonts and a corner
 * radius. No outside service: the numbers are counted from the CSS, so the same page always gives the same proposal.
 * The owner confirms each proposed value in the editor before anything changes. Pure: the fetch is in the API route.
 */
import { sanitizeColourValue } from './sanitize'
import type { ThemeStyles } from './types'

export type ClonedColour = { id: string; label: string; value: string; uses: number }
export type ClonedTheme = {
  colours: ClonedColour[]
  headingFont: string
  bodyFont: string
  radius: number | null
  note: string
  /** Optional extras read from the CSS. Each is a group the owner can tick on or off. */
  typeScale?: Partial<Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'body', number>>
  button?: { paddingY: number; paddingX: number }
  linkColour?: string
  field?: { borderWidth: number; radius: number | null }
  charts?: string[]
}

export type ClonePick = { colours: string[]; radius: boolean; typeScale?: boolean; button?: boolean; links?: boolean; fields?: boolean; charts?: boolean }

const HEX = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi

function expand(hex: string): string {
  const h = hex.toLowerCase()
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h
}

function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

const luma = (hex: string): number => {
  const [r, g, b] = rgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

const saturation = (hex: string): number => {
  const [r, g, b] = rgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

/** Counts hex colours in CSS and HTML text, most used first. Pure white and black are counted like any other. */
export function countColours(text: string): Array<{ hex: string; uses: number }> {
  const counts = new Map<string, number>()
  for (const match of text.matchAll(HEX)) {
    const hex = expand(match[0])
    counts.set(hex, (counts.get(hex) ?? 0) + 1)
  }
  return [...counts.entries()].map(([hex, uses]) => ({ hex, uses })).sort((a, b) => b.uses - a.uses || (a.hex < b.hex ? -1 : 1))
}

function firstFont(value: string): string {
  const first = value.split(',')[0]?.trim().replace(/^["']|["']$/g, '') ?? ''
  return /^[A-Za-z0-9 _-]{2,60}$/.test(first) && !/^(inherit|initial|unset|serif|sans-serif|monospace|system-ui|-apple-system)$/i.test(first) ? first : ''
}

const HEXC = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i

function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d === 0) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}

/** Type scale, button padding, link colour, field look and chart colours, when the CSS states them plainly. */
function extractExtras(text: string, counted: Array<{ hex: string; uses: number }>, taken: string[]): Partial<ClonedTheme> {
  const out: Partial<ClonedTheme> = {}
  const toPx = (n: string, unit: string) => Math.round(Number(n) * (unit === 'px' ? 1 : 16))
  // Only a rule for the plain heading counts: `.card h1` is one component's size, not the site's.
  const scale: NonNullable<ClonedTheme['typeScale']> = {}
  for (const level of [1, 2, 3, 4, 5, 6] as const) {
    const m = new RegExp(`(?:^|[,}])\\s*h${level}\\s*(?:,[^{]*)?\\{[^}]*font-size\\s*:\\s*([\\d.]+)(px|rem|em)`, 'i').exec(text)
    if (m) {
      const px = toPx(m[1], m[2])
      if (px >= 12 && px <= 120) scale[`h${level}` as 'h1'] = px
    }
  }
  // Headings that do not get smaller from h1 down come from a reset, not from a type scale.
  const read = [scale.h1, scale.h2, scale.h3, scale.h4, scale.h5, scale.h6].filter((px) => px !== undefined)
  if (read.length > 1 && (read[0] <= read[read.length - 1] || read.some((px, i) => i > 0 && px > read[i - 1]))) {
    for (const id of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const) delete scale[id]
  }
  const body = /\bbody\s*\{[^}]*font-size\s*:\s*([\d.]+)(px|rem|em)/i.exec(text)
  if (body) {
    const px = toPx(body[1], body[2])
    if (px >= 12 && px <= 24) scale.body = px
  }
  if (Object.keys(scale).length) out.typeScale = scale
  const btn = /\.(?:btn|button)[^{]*\{[^}]*padding\s*:\s*(\d{1,2})px\s+(\d{1,3})px/i.exec(text)
  if (btn) out.button = { paddingY: Number(btn[1]), paddingX: Number(btn[2]) }
  const link = /(?:^|[\s,}])a\s*(?:,[^{]*)?\{(?:[^}]*[;\s])?color\s*:\s*(#[0-9a-f]{3,6})\b/i.exec(text)?.[1]
  if (link && HEXC.test(link)) out.linkColour = expand(link)
  const field = /(?:input|select|textarea)[^{]*\{[^}]*border(?:-width)?\s*:\s*(\d)px[^}]*/i.exec(text)
  const fieldRadius = /(?:input|select|textarea)[^{]*\{[^}]*border-radius\s*:\s*(\d{1,2})px/i.exec(text)
  if (field || fieldRadius) out.field = { borderWidth: field ? Number(field[1]) : 1, radius: fieldRadius ? Number(fieldRadius[1]) : null }
  const series: string[] = []
  for (const c of counted) {
    if (saturation(c.hex) < 0.35 || luma(c.hex) < 0.12 || luma(c.hex) > 0.85) continue
    if (series.some((x) => Math.abs(hue(x) - hue(c.hex)) < 28)) continue
    series.push(c.hex)
    if (series.length === 6) break
  }
  const merged = [...new Set([...taken.filter((t) => saturation(t) > 0.35 && luma(t) > 0.12 && luma(t) < 0.85), ...series])].slice(0, 6)
  if (merged.length >= 3) out.charts = merged
  return out
}

/** Proposes a theme from page text. `text` is the page's HTML plus its stylesheets, already size limited. */
export function extractThemeFromText(text: string): ClonedTheme {
  const counted = countColours(text)
  const total = counted.reduce((sum, c) => sum + c.uses, 0)
  const meta = /<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-f]{3,6})["']/i.exec(text)?.[1]
  const bodyBg = /body\s*\{[^}]*background(?:-color)?\s*:\s*(#[0-9a-f]{3,6})/i.exec(text)?.[1]
  const bodyColour = /body\s*\{[^}]*[^-]color\s*:\s*(#[0-9a-f]{3,6})/i.exec(text)?.[1]

  const light = counted.filter((c) => luma(c.hex) > 0.9)
  const darkText = counted.filter((c) => luma(c.hex) < 0.3 && saturation(c.hex) < 0.5)
  const vivid = counted.filter((c) => saturation(c.hex) > 0.35 && luma(c.hex) > 0.12 && luma(c.hex) < 0.85)

  const background = bodyBg ? expand(bodyBg) : (light[0]?.hex ?? '#ffffff')
  const ink = bodyColour ? expand(bodyColour) : (darkText[0]?.hex ?? '#111827')
  const accent = vivid[0]?.hex ?? (meta ? expand(meta) : '')
  const primary = meta ? expand(meta) : (vivid[1]?.hex ?? ink)
  const surface = counted.find((c) => c.hex !== background && luma(c.hex) > 0.85 && luma(c.hex) <= 0.99)?.hex ?? ''
  const border = counted.find((c) => luma(c.hex) > 0.7 && luma(c.hex) < 0.93 && saturation(c.hex) < 0.2 && c.hex !== surface && c.hex !== background)?.hex ?? ''

  const uses = (hex: string) => counted.find((c) => c.hex === hex)?.uses ?? 0
  const colours: ClonedColour[] = [
    { id: 'background', label: 'Background', value: background, uses: uses(background) },
    { id: 'text', label: 'Text', value: ink, uses: uses(ink) },
    { id: 'primary', label: 'Primary', value: primary, uses: uses(primary) },
    ...(accent ? [{ id: 'accent', label: 'Accent', value: accent, uses: uses(accent) }] : []),
    ...(surface ? [{ id: 'surface', label: 'Surface', value: surface, uses: uses(surface) }] : []),
    ...(border ? [{ id: 'border', label: 'Border', value: border, uses: uses(border) }] : []),
  ].filter((c, i, all) => c.value && all.findIndex((o) => o.id === c.id) === i)

  const headingFont = firstFont(/\bh1\s*[,{][^}]*font-family\s*:\s*([^;}]+)/i.exec(text)?.[1] ?? '')
  const bodyFont = firstFont(/\bbody\s*\{[^}]*font-family\s*:\s*([^;}]+)/i.exec(text)?.[1] ?? '') || firstFont(/font-family\s*:\s*([^;}]+)/i.exec(text)?.[1] ?? '')

  const radii = [...text.matchAll(/border-radius\s*:\s*(\d{1,2})px/gi)].map((m) => Number(m[1])).filter((n) => n > 0)
  const radius = radii.length ? [...radii].sort((a, b) => a - b)[Math.floor(radii.length / 2)] : null

  const extras = extractExtras(text, counted, [background, ink, primary, accent])
  const note = total === 0 ? 'No colours were found on that page. It may draw its styles with a script.' : `Read ${total} colour values from the page.`
  return { colours, headingFont, bodyFont, radius, note, ...extras }
}

/** Applies the chosen proposed colours (by id) and radius to a theme. Colours go through the theme's colour check. */
export function applyClonedTheme(styles: ThemeStyles, cloned: ClonedTheme, pick: ClonePick): ThemeStyles {
  const next: ThemeStyles = structuredClone(styles)
  for (const proposal of cloned.colours) {
    if (!pick.colours.includes(proposal.id)) continue
    const target = next.colours.find((c) => c.id === proposal.id)
    const value = sanitizeColourValue(proposal.value)
    if (target && value) {
      target.value = value
      target.darkValue = ''
    }
  }
  if (pick.radius && cloned.radius !== null) {
    next.buttons = next.buttons.map((button) => ({ ...button, radius: cloned.radius as number }))
    next.globals.forms.fieldRadius = cloned.radius
  }
  if (pick.typeScale && cloned.typeScale) {
    for (const t of next.typography) {
      const px = cloned.typeScale[t.id as 'h1']
      if (px) {
        const ratio = px / t.size
        t.size = px
        t.sizeTablet = t.sizeTablet ? Math.max(12, Math.round(t.sizeTablet * ratio)) : 0
        t.sizeMobile = t.sizeMobile ? Math.max(12, Math.round(t.sizeMobile * ratio)) : 0
      }
    }
  }
  if (pick.button && cloned.button) next.buttons = next.buttons.map((b) => ({ ...b, paddingY: cloned.button!.paddingY, paddingX: cloned.button!.paddingX }))
  if (pick.links && cloned.linkColour) {
    const link = next.typography.find((t) => t.id === 'link')
    const value = sanitizeColourValue(cloned.linkColour)
    if (link && value) link.colour = value
  }
  if (pick.fields && cloned.field) {
    next.globals.forms.fieldBorderWidth = Math.min(6, cloned.field.borderWidth)
    if (cloned.field.radius !== null) next.globals.forms.fieldRadius = Math.min(40, cloned.field.radius)
  }
  if (pick.charts && cloned.charts) {
    next.globals.charts.series = next.globals.charts.series.map((_, i) => sanitizeColourValue(cloned.charts![i] ?? '') || '')
  }
  return next
}
