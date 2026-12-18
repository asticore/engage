/**
 * Quick theme generator and simple mode. Pure and deterministic: the same options and seed give the same theme.
 * Each step writes absolute values (not changes relative to the current theme), so a step can be applied alone
 * (simple mode) or all together (the quick generator). The result is an ordinary theme, refined in the full editor.
 */
import { hslToHex, seedNumber } from '@/features/themeStyles/styleCards'
import { base } from '@/features/themeStyles/presets'
import type { ThemePresetData, ThemeStyles } from '@/features/themeStyles/types'

import { contrastRatio, parseHex } from './editorLogic'
import type { InstalledFontOption } from './TypographyControls'

export type Corner = 'square' | 'slight' | 'rounded' | 'pill'
export type SchemeMode = 'light' | 'dark' | 'both'
export type Density = 'compact' | 'default' | 'comfortable'
export type ShadowMood = 'flat' | 'soft' | 'bold'
export type ButtonLook = 'solid' | 'outline' | 'soft'
export type TextSize = 'small' | 'default' | 'large'
export type Mood = 'calm' | 'bold' | 'playful' | 'corporate'

export type QuickOptions = {
  corner: Corner
  /** Installed font id, or 'heading' / 'body' for the theme's own fonts. */
  headingFont: string
  bodyFont: string
  /** Brand and accent as #rrggbb. */
  brand: string
  accent: string
  mode: SchemeMode
  density: Density
  shadow: ShadowMood
  buttons: ButtonLook
  textSize: TextSize
}

export const DEFAULT_QUICK: QuickOptions = {
  corner: 'slight',
  headingFont: 'heading',
  bodyFont: 'body',
  brand: '#2e3192',
  accent: '#c2410c',
  mode: 'both',
  density: 'default',
  shadow: 'soft',
  buttons: 'solid',
  textSize: 'default',
}

export const CORNERS: ReadonlyArray<{ id: Corner; label: string; radius: number }> = [
  { id: 'square', label: 'Square', radius: 0 },
  { id: 'slight', label: 'Slightly rounded', radius: 6 },
  { id: 'rounded', label: 'Rounded', radius: 14 },
  { id: 'pill', label: 'Pill', radius: 999 },
]

/** Curated heading and body pairs. They apply only when both families are installed in Site fonts. */
export const FONT_PAIRS: ReadonlyArray<{ id: string; label: string; heading: string; body: string }> = [
  { id: 'classic', label: 'Classic: Playfair Display and Source Sans 3', heading: 'Playfair Display', body: 'Source Sans 3' },
  { id: 'modern', label: 'Modern: Inter and Inter', heading: 'Inter', body: 'Inter' },
  { id: 'editorial', label: 'Editorial: Merriweather and Open Sans', heading: 'Merriweather', body: 'Open Sans' },
  { id: 'friendly', label: 'Friendly: Poppins and Nunito', heading: 'Poppins', body: 'Nunito' },
  { id: 'technical', label: 'Technical: Space Grotesk and Inter', heading: 'Space Grotesk', body: 'Inter' },
  { id: 'elegant', label: 'Elegant: Cormorant Garamond and Lato', heading: 'Cormorant Garamond', body: 'Lato' },
]

/** Finds an installed font by family name. */
export function findFont(family: string, fonts: readonly InstalledFontOption[]): string | null {
  const want = family.toLowerCase()
  return fonts.find((f) => f.label.toLowerCase().includes(want))?.id ?? null
}

/** The installed fonts for a curated pair, or null when either is missing. */
export function resolvePair(pairId: string, fonts: readonly InstalledFontOption[]): { headingFont: string; bodyFont: string } | null {
  const pair = FONT_PAIRS.find((p) => p.id === pairId)
  if (!pair) return null
  const h = findFont(pair.heading, fonts)
  const b = findFont(pair.body, fonts)
  return h && b ? { headingFont: h, bodyFont: b } : null
}

export const MOODS: Record<Mood, { label: string; set: Partial<QuickOptions>; hue: number; saturation: number }> = {
  calm: { label: 'Calm', set: { corner: 'rounded', shadow: 'soft', density: 'comfortable', buttons: 'soft', textSize: 'default' }, hue: 190, saturation: 35 },
  bold: { label: 'Bold', set: { corner: 'square', shadow: 'bold', density: 'default', buttons: 'solid', textSize: 'large' }, hue: 355, saturation: 80 },
  playful: { label: 'Playful', set: { corner: 'pill', shadow: 'soft', density: 'comfortable', buttons: 'solid', textSize: 'default' }, hue: 285, saturation: 65 },
  corporate: { label: 'Corporate', set: { corner: 'slight', shadow: 'flat', density: 'default', buttons: 'solid', textSize: 'default' }, hue: 215, saturation: 55 },
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function hexToHsl(hex: string): [number, number, number] {
  const rgb = parseHex(hex) ?? [0, 0, 0]
  const [r, g, b] = rgb.map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l * 100]
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  return [h, s * 100, l * 100]
}

/** Mixes two hex colours; t is the share of `b`, 0 to 1. */
export function mixHex(a: string, b: string, t: number): string {
  const x = parseHex(a) ?? [0, 0, 0]
  const y = parseHex(b) ?? [255, 255, 255]
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
}

/** A random but harmonious brand and accent from a seed. Locked colours are kept. */
export function randomPalette(seed: string, current: { brand: string; accent: string }, locks: { brand?: boolean; accent?: boolean } = {}): { brand: string; accent: string } {
  const n = seedNumber(seed)
  const hue = n % 360
  const sat = 45 + ((n >> 8) % 40)
  const brand = locks.brand ? current.brand : hslToHex(hue, sat, 34 + ((n >> 14) % 12))
  const [bh] = hexToHsl(brand)
  const offsets = [30, 150, 180, 210]
  const accent = locks.accent ? current.accent : hslToHex(bh + offsets[(n >> 18) % offsets.length], clamp(sat + 10, 45, 90), 40 + ((n >> 22) % 10))
  return { brand, accent }
}

/** Accent that goes with a brand colour (a gentle complement). */
export function accentFor(brand: string): string {
  const [h, s] = hexToHsl(brand)
  return hslToHex(h + 150, clamp(s + 10, 45, 85), 40)
}

// ---------- steps ----------

type Data = ThemePresetData

function setColour(data: Data, id: string, value: string, darkValue?: string): void {
  const c = data.colours.find((x) => x.id === id)
  if (!c) return
  c.value = value
  if (darkValue !== undefined) c.darkValue = darkValue
}

/** Colours from the brand and accent, for light, dark or both. */
export function stepPalette(data: Data, o: Pick<QuickOptions, 'brand' | 'accent' | 'mode'>): void {
  const [h, s0] = hexToHsl(o.brand)
  const s = clamp(s0, 15, 80)
  const light = {
    background: hslToHex(h, Math.min(s, 30) * 0.4, 98),
    surface: '#ffffff',
    border: hslToHex(h, Math.min(s, 30) * 0.5, 88),
    text: hslToHex(h, Math.min(s, 35), 12),
    secondary: hslToHex(h, Math.min(s, 20), 40),
    primary: o.brand,
    accent: o.accent,
  }
  const dark = {
    background: hslToHex(h, s * 0.4, 9),
    surface: hslToHex(h, s * 0.4, 14),
    border: hslToHex(h, s * 0.35, 24),
    text: hslToHex(h, 15, 93),
    secondary: hslToHex(h, 12, 70),
    primary: hslToHex(h, clamp(s, 30, 80), 68),
    accent: hslToHex(hexToHsl(o.accent)[0], clamp(hexToHsl(o.accent)[1], 45, 85), 64),
  }
  for (const id of Object.keys(light) as Array<keyof typeof light>) {
    if (o.mode === 'dark') setColour(data, id, dark[id], '')
    else setColour(data, id, light[id], o.mode === 'both' ? dark[id] : '')
  }
}

const RADIUS: Record<Corner, { btn: number; field: number; sm: number; md: number; lg: number; image: number; card: number }> = {
  square: { btn: 0, field: 0, sm: 0, md: 0, lg: 0, image: 0, card: 0 },
  slight: { btn: 6, field: 6, sm: 3, md: 6, lg: 12, image: 4, card: 8 },
  rounded: { btn: 14, field: 12, sm: 6, md: 14, lg: 24, image: 14, card: 18 },
  pill: { btn: 999, field: 22, sm: 10, md: 20, lg: 32, image: 24, card: 28 },
}

export function stepCorner(data: Data, corner: Corner): void {
  const r = RADIUS[corner]
  data.buttons = data.buttons.map((b) => ({ ...b, radius: r.btn }))
  data.globals.forms.fieldRadius = r.field
  data.globals.scales = { ...data.globals.scales, radiusSm: r.sm, radiusMd: r.md, radiusLg: r.lg }
  data.globals.images.radius = r.image
  data.globals.components.cardRadius = r.card
  data.globals.components.alertRadius = r.card
  data.globals.components.badgeRadius = corner === 'square' ? 0 : 999
  data.globals.calendar.radius = r.sm
  data.globals.charts.radius = Math.min(r.sm, 24)
  data.tables = data.tables.map((t) => ({ ...t, radius: Math.min(r.md, 20) }))
}

/** The Roundness choice nearest to the theme's current values, so Undo, Redo and presets keep the select in step. */
export function readCorner(data: Data): Corner {
  const md = data.globals.scales.radiusMd
  let best: Corner = 'slight'
  let gap = Infinity
  for (const id of Object.keys(RADIUS) as Corner[]) {
    const d = Math.abs(RADIUS[id].md - md)
    if (d < gap) { gap = d; best = id }
  }
  return best
}

const DENSITY: Record<Density, number> = { compact: 0.8, default: 1, comfortable: 1.25 }

/** The Density choice nearest to the theme's current spacing base, so Undo and Redo keep the select in step. */
export function readDensity(data: Data): Density {
  const ratio = data.globals.scales.spaceBase / base().globals.scales.spaceBase
  let best: Density = 'default'
  let gap = Infinity
  for (const id of Object.keys(DENSITY) as Density[]) {
    const d = Math.abs(DENSITY[id] - ratio)
    if (d < gap) { gap = d; best = id }
  }
  return best
}

export function stepDensity(data: Data, density: Density): void {
  const f = DENSITY[density]
  const d = base()
  data.buttons = data.buttons.map((b) => {
    const ref = d.buttons.find((x) => x.id === b.id) ?? d.buttons[0]
    return { ...b, paddingY: Math.round(ref.paddingY * f), paddingX: Math.round(ref.paddingX * f) }
  })
  const fm = d.globals.forms
  data.globals.forms.fieldPaddingY = clamp(Math.round(fm.fieldPaddingY * f), 4, 30)
  data.globals.forms.fieldPaddingX = clamp(Math.round(fm.fieldPaddingX * f), 4, 30)
  const c = d.globals.containers
  data.globals.containers = {
    ...data.globals.containers,
    gapDesktop: Math.round(c.gapDesktop * f),
    gapTablet: Math.round(c.gapTablet * f),
    gapMobile: Math.round(c.gapMobile * f),
    sectionPaddingDesktop: Math.round(c.sectionPaddingDesktop * f),
    sectionPaddingTablet: Math.round(c.sectionPaddingTablet * f),
    sectionPaddingMobile: Math.round(c.sectionPaddingMobile * f),
  }
  data.globals.scales.spaceBase = clamp(Math.round(d.globals.scales.spaceBase * f), 2, 16)
  data.tables = data.tables.map((t) => {
    const ref = d.tables.find((x) => x.id === t.id) ?? d.tables[0]
    return { ...t, cellPaddingY: Math.round(ref.cellPaddingY * f), cellPaddingX: Math.round(ref.cellPaddingX * f) }
  })
}

export function stepShadow(data: Data, shadow: ShadowMood): void {
  const g = data.globals
  if (shadow === 'flat') {
    g.components.cardShadow = 'none'
    g.images.shadow = 'none'
    data.buttons = data.buttons.map((b) => ({ ...b, shadow: 'none' }))
  } else if (shadow === 'soft') {
    g.components.cardShadow = 'soft'
    g.images.shadow = 'none'
    data.buttons = data.buttons.map((b) => ({ ...b, shadow: 'none' }))
  } else {
    g.components.cardShadow = 'strong'
    g.images.shadow = 'medium'
    data.buttons = data.buttons.map((b) => ({ ...b, shadow: 'medium', hover: { ...b.hover, lift: true } }))
  }
}

export function stepButtons(data: Data, look: ButtonLook): void {
  const colour = (id: string) => data.colours.find((c) => c.id === id)?.value ?? '#000000'
  data.buttons = data.buttons.map((b) => {
    if (b.id === 'secondary') return b
    if (look === 'solid') return { ...b, bg: '@primary', text: '@background', borderColour: '@primary', hover: { ...b.hover, bg: '@accent', text: '@background', borderColour: '@accent' } }
    if (look === 'outline') return { ...b, bg: 'transparent', text: '@primary', borderColour: '@primary', hover: { ...b.hover, bg: '@primary', text: '@background', borderColour: '@primary' } }
    const tint = mixHex(colour('primary'), colour('background'), 0.86)
    const tintHover = mixHex(colour('primary'), colour('background'), 0.74)
    return { ...b, bg: tint, text: '@primary', borderColour: 'transparent', hover: { ...b.hover, bg: tintHover, text: '@primary', borderColour: 'transparent' } }
  })
}

const SIZE: Record<TextSize, number> = { small: 0.9, default: 1, large: 1.12 }

export function stepTextSize(data: Data, size: TextSize): void {
  const f = SIZE[size]
  const d = base()
  data.typography = data.typography.map((t) => {
    const ref = d.typography.find((x) => x.id === t.id)
    if (!ref) return t
    const s = (n: number) => (n > 0 ? Math.round(n * f) : 0)
    return { ...t, size: s(ref.size), sizeTablet: s(ref.sizeTablet), sizeMobile: s(ref.sizeMobile) }
  })
  data.globals.forms.fieldFontSize = clamp(Math.round(d.globals.forms.fieldFontSize * f), 12, 24)
}

export function stepFonts(data: Data, headingFont: string, bodyFont: string): void {
  data.typography = data.typography.map((t) => {
    if (/^h[1-6]$/.test(t.id)) return { ...t, fontFamily: headingFont }
    if (t.system && ['body', 'small', 'caption', 'link'].includes(t.id)) return { ...t, fontFamily: bodyFont }
    return t
  })
}

/** The whole quick theme from the options. */
export function buildQuickTheme(o: QuickOptions, start?: ThemePresetData): ThemePresetData {
  const data = start ? structuredClone(start) : base()
  stepPalette(data, o)
  stepCorner(data, o.corner)
  stepDensity(data, o.density)
  stepShadow(data, o.shadow)
  stepButtons(data, o.buttons)
  stepTextSize(data, o.textSize)
  stepFonts(data, o.headingFont, o.bodyFont)
  fixContrast(data)
  return data
}

/** Applies mood shortcuts: sets several options at once, keeping fonts and mode. */
export function applyMood(o: QuickOptions, mood: Mood): QuickOptions {
  const m = MOODS[mood]
  const brand = hslToHex(m.hue, m.saturation, 36)
  return { ...o, ...m.set, brand, accent: accentFor(brand) }
}

/** Several different themes from the same options: different palettes and mood-shaped variations. */
export function variations(o: QuickOptions, seed: string, count = 4, locks: { brand?: boolean; accent?: boolean } = {}, start?: ThemePresetData): Array<{ options: QuickOptions; data: ThemePresetData }> {
  return Array.from({ length: count }, (_, i) => {
    const palette = i === 0 && !Object.keys(locks).length ? { brand: o.brand, accent: o.accent } : randomPalette(`${seed}#${i}`, o, locks)
    const options = { ...o, ...palette }
    return { options, data: buildQuickTheme(options, start) }
  })
}

// ---------- contrast ----------

export type ContrastRow = { id: string; label: string; dark: boolean; fg: string; bg: string; ratio: number; pass: boolean }

const PAIRS: ReadonlyArray<{ id: string; label: string; fg: string; bg: string; min: number }> = [
  { id: 'text-bg', label: 'Text on page', fg: 'text', bg: 'background', min: 4.5 },
  { id: 'text-surface', label: 'Text on cards', fg: 'text', bg: 'surface', min: 4.5 },
  { id: 'muted-bg', label: 'Muted text on page', fg: 'secondary', bg: 'background', min: 4.5 },
  { id: 'accent-bg', label: 'Links on page', fg: 'accent', bg: 'background', min: 4.5 },
  { id: 'button', label: 'Button text on primary', fg: 'background', bg: 'primary', min: 4.5 },
  { id: 'error-bg', label: 'Error text on page', fg: 'error', bg: 'background', min: 4.5 },
  { id: 'success-bg', label: 'Success text on page', fg: 'success', bg: 'background', min: 3 },
  { id: 'warning-bg', label: 'Warning text on page', fg: 'warning', bg: 'background', min: 3 },
]

type Coloured = Pick<ThemeStyles, 'colours'>

function valueOf(s: Coloured, id: string, dark: boolean): string {
  const c = s.colours.find((x) => x.id === id)
  return c ? (dark && c.darkValue ? c.darkValue : c.value) : ''
}

/** Contrast of every text-on-colour pair, in light mode and (where set) dark mode. */
export function contrastReport(s: Coloured): ContrastRow[] {
  const hasDark = s.colours.some((c) => c.darkValue)
  const rows: ContrastRow[] = []
  for (const dark of hasDark ? [false, true] : [false]) {
    for (const p of PAIRS) {
      const fg = valueOf(s, p.fg, dark)
      const bg = valueOf(s, p.bg, dark)
      const ratio = contrastRatio(fg, bg)
      if (ratio === null) continue
      rows.push({ id: p.id, label: p.label, dark, fg, bg, ratio, pass: ratio >= p.min })
    }
  }
  return rows
}

/** Moves one colour's lightness away from `against` until it reaches `min`, keeping hue and saturation. */
function nudge(colour: string, against: string, min: number): string {
  const [h, s, l] = hexToHsl(colour)
  const againstLight = (hexToHsl(against)[2] ?? 50) > 50
  let out = colour
  for (let step = 1; step <= 60; step += 1) {
    const next = hslToHex(h, s, clamp(l + (againstLight ? -step : step) * 1.5, 0, 100))
    out = next
    if ((contrastRatio(next, against) ?? 0) >= min) break
  }
  return out
}

/** Auto-fixes every failing pair to AA by adjusting the foreground colour (the button pair moves the primary). Returns what changed. */
export function fixContrast(data: Data): string[] {
  const changed: string[] = []
  for (const dark of [false, true]) {
    if (dark && !data.colours.some((c) => c.darkValue)) continue
    for (const p of PAIRS) {
      const moveId = p.id === 'button' ? 'primary' : p.fg
      const against = p.id === 'button' ? p.fg : p.bg
      const target = data.colours.find((c) => c.id === moveId)
      if (!target) continue
      const get = (id: string) => valueOf({ colours: data.colours }, id, dark)
      const fgNow = get(moveId)
      const bgNow = get(against)
      if ((contrastRatio(fgNow, bgNow) ?? 99) >= p.min) continue
      const fixed = nudge(fgNow, bgNow, p.min)
      if (dark) target.darkValue = fixed
      else target.value = fixed
      changed.push(`${target.name} (${dark ? 'dark' : 'light'})`)
    }
  }
  return changed
}
