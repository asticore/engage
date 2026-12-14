/**
 * Theme styles sanitiser. Pure. Every value that can end up in generated CSS passes through here,
 * so nothing but known-safe tokens (colours, numbers, slugs, enum words) ever reaches a <style> block.
 * sanitizeThemeStyles never throws: any input, however hostile or broken, gives a valid ThemeStyles.
 */
import {
  DEFAULT_BUTTONS,
  CHART_SERIES_SLOTS,
  DEFAULT_COLOURS,
  DEFAULT_GLOBALS,
  DEFAULT_TABLES,
  DEFAULT_TYPE_PRESETS,
  DEFAULT_TYPOGRAPHY,
  CLASS_PROPS,
  LIMITS,
  SYSTEM_BUTTON_IDS,
  SYSTEM_COLOUR_IDS,
  SYSTEM_TYPE_IDS,
  type ButtonStyle,
  type ClassProp,
  type ThemeClass,
  type ThemeGlobals,
  type ThemePreset,
  type ThemePresetData,
  type ShadowLevel,
  type TableAlign,
  type TableBorders,
  type TableStyle,
  type TextTransform,
  type ThemeColour,
  type ThemeStyles,
  type TypePreset,
  type TypeStyle,
} from './types'

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const FUNC = /^(?:rgb|rgba|hsl|hsla)\([0-9., %/]{1,60}\)$/i
const REF = /^@([a-z0-9-]{1,32})$/
const SLUG = /^[a-z0-9-]{1,32}$/
const FONT_ID = /^[a-z0-9-]{1,60}$/

/** A literal colour, `transparent` or an `@id` reference. Anything else gives ''. */
export function sanitizeColourValue(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.trim()
  if (s.length === 0 || s.length > 80) return ''
  if (HEX.test(s)) return s.toLowerCase()
  if (FUNC.test(s)) return s.toLowerCase()
  if (s.toLowerCase() === 'transparent') return 'transparent'
  if (REF.test(s)) return s
  return ''
}

/** A literal colour only (no `@id` reference). */
function literalColour(v: unknown): string {
  const s = sanitizeColourValue(v)
  return s.startsWith('@') ? '' : s
}

/** Lower-case slug, [a-z0-9-], at most `max` characters. Returns '' when nothing usable is left. */
export function sanitizeSlug(v: unknown, max: number = 32): string {
  if (typeof v !== 'string') return ''
  const s = v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '')
  return s
}

export function sanitizeNumber(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
}

function asRecord(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

function cleanName(v: unknown, fallback: string): string {
  let s = ''
  if (typeof v === 'string') {
    for (const ch of v) {
      const code = ch.charCodeAt(0)
      s += code < 32 || code === 127 ? ' ' : ch
    }
    s = s.replace(/\s+/g, ' ').trim().slice(0, LIMITS.name).trim()
  }
  return s || fallback
}

const TRANSFORMS = ['none', 'uppercase', 'lowercase', 'capitalize'] as const satisfies readonly TextTransform[]
const SHADOWS = ['none', 'soft', 'medium', 'strong'] as const satisfies readonly ShadowLevel[]
const BORDERS = ['all', 'rows', 'none'] as const satisfies readonly TableBorders[]
const ALIGNS = ['left', 'center', 'right'] as const satisfies readonly TableAlign[]
const RESPONSIVE = ['scroll', 'stack'] as const

/** Colour reference field: '' when invalid or pointing at a colour that does not exist. */
function ref(v: unknown, ids: ReadonlySet<string>, fallback: string): string {
  if (v === undefined || v === null) return fallback
  const s = sanitizeColourValue(v)
  if (s.startsWith('@') && !ids.has(s.slice(1))) return ''
  return s
}

function sanitizeColours(input: unknown): ThemeColour[] {
  const list = Array.isArray(input) ? input : []
  const byId = new Map<string, Record<string, unknown>>()
  const customOrder: string[] = []
  for (const raw of list) {
    const rec = asRecord(raw)
    const id = typeof rec.id === 'string' && SLUG.test(rec.id) ? rec.id : ''
    if (!id || byId.has(id)) continue
    byId.set(id, rec)
    if (!(SYSTEM_COLOUR_IDS as readonly string[]).includes(id)) customOrder.push(id)
  }
  const out: ThemeColour[] = []
  for (const def of DEFAULT_COLOURS) {
    const rec = byId.get(def.id)
    if (!rec) {
      out.push({ ...def })
      continue
    }
    out.push({
      id: def.id,
      name: cleanName(rec.name, def.name),
      value: literalColour(rec.value) || def.value,
      darkValue: literalColour(rec.darkValue),
      system: true,
    })
  }
  for (const id of customOrder) {
    if (out.length >= LIMITS.colours) break
    const rec = byId.get(id)!
    out.push({
      id,
      name: cleanName(rec.name, id),
      value: literalColour(rec.value) || '#000000',
      darkValue: literalColour(rec.darkValue),
      system: false,
    })
  }
  return out
}

function sanitizeType(rec: Record<string, unknown>, id: string, base: TypeStyle, colourIds: ReadonlySet<string>, system: boolean): TypeStyle {
  const fam = typeof rec.fontFamily === 'string' ? rec.fontFamily : undefined
  const fontFamily = fam === undefined ? base.fontFamily : fam === '' || fam === 'heading' || fam === 'body' || FONT_ID.test(fam) ? fam : base.fontFamily
  return {
    id,
    name: cleanName(rec.name, base.name),
    system,
    fontFamily,
    size: sanitizeNumber(rec.size, 8, 120, base.size),
    sizeTablet: sanitizeNumber(rec.sizeTablet, 0, 120, base.sizeTablet),
    sizeMobile: sanitizeNumber(rec.sizeMobile, 0, 120, base.sizeMobile),
    weight: Math.round(sanitizeNumber(rec.weight, 100, 900, base.weight) / 100) * 100,
    lineHeight: sanitizeNumber(rec.lineHeight, 0.8, 3, base.lineHeight),
    letterSpacing: sanitizeNumber(rec.letterSpacing, -5, 20, base.letterSpacing),
    transform: pick(rec.transform, TRANSFORMS, base.transform),
    colour: ref(rec.colour, colourIds, base.colour),
  }
}

function sanitizeTypography(input: unknown, colourIds: ReadonlySet<string>): TypeStyle[] {
  const list = Array.isArray(input) ? input : []
  const byId = new Map<string, Record<string, unknown>>()
  const customOrder: string[] = []
  for (const raw of list) {
    const rec = asRecord(raw)
    const id = typeof rec.id === 'string' && SLUG.test(rec.id) ? rec.id : ''
    if (!id || byId.has(id)) continue
    byId.set(id, rec)
    if (!(SYSTEM_TYPE_IDS as readonly string[]).includes(id)) customOrder.push(id)
  }
  const body = DEFAULT_TYPOGRAPHY.find((t) => t.id === 'body')!
  const out: TypeStyle[] = []
  for (const def of DEFAULT_TYPOGRAPHY) {
    const rec = byId.get(def.id)
    out.push(rec ? sanitizeType(rec, def.id, def, colourIds, true) : { ...def })
  }
  for (const id of customOrder) {
    if (out.length >= LIMITS.typography) break
    out.push(sanitizeType(byId.get(id)!, id, { ...body, system: false }, colourIds, false))
  }
  return out
}

function sanitizeButton(rec: Record<string, unknown>, id: string, base: ButtonStyle, colourIds: ReadonlySet<string>, system: boolean): ButtonStyle {
  const hover = asRecord(rec.hover)
  return {
    id,
    name: cleanName(rec.name, base.name),
    system,
    bg: ref(rec.bg, colourIds, base.bg),
    text: ref(rec.text, colourIds, base.text),
    borderColour: ref(rec.borderColour, colourIds, base.borderColour),
    borderWidth: sanitizeNumber(rec.borderWidth, 0, 8, base.borderWidth),
    radius: sanitizeNumber(rec.radius, 0, 999, base.radius),
    shadow: pick(rec.shadow, SHADOWS, base.shadow),
    paddingY: sanitizeNumber(rec.paddingY, 0, 80, base.paddingY),
    paddingX: sanitizeNumber(rec.paddingX, 0, 80, base.paddingX),
    fontSize: sanitizeNumber(rec.fontSize, 10, 40, base.fontSize),
    weight: Math.round(sanitizeNumber(rec.weight, 100, 900, base.weight) / 100) * 100,
    letterSpacing: sanitizeNumber(rec.letterSpacing, -5, 20, base.letterSpacing),
    transform: pick(rec.transform, TRANSFORMS, base.transform),
    transition: sanitizeNumber(rec.transition, 0, 1000, base.transition),
    hover: {
      bg: ref(hover.bg, colourIds, base.hover.bg),
      text: ref(hover.text, colourIds, base.hover.text),
      borderColour: ref(hover.borderColour, colourIds, base.hover.borderColour),
      lift: typeof hover.lift === 'boolean' ? hover.lift : base.hover.lift,
    },
  }
}

function sanitizeButtons(input: unknown, colourIds: ReadonlySet<string>): ButtonStyle[] {
  const list = Array.isArray(input) ? input : []
  const byId = new Map<string, Record<string, unknown>>()
  const customOrder: string[] = []
  for (const raw of list) {
    const rec = asRecord(raw)
    const id = typeof rec.id === 'string' && SLUG.test(rec.id) ? rec.id : ''
    if (!id || byId.has(id)) continue
    byId.set(id, rec)
    if (!(SYSTEM_BUTTON_IDS as readonly string[]).includes(id)) customOrder.push(id)
  }
  const out: ButtonStyle[] = []
  for (const def of DEFAULT_BUTTONS) {
    const rec = byId.get(def.id)
    out.push(rec ? sanitizeButton(rec, def.id, def, colourIds, true) : structuredClone(def))
  }
  const primary = DEFAULT_BUTTONS[0]
  for (const id of customOrder) {
    if (out.length >= LIMITS.buttons) break
    out.push(sanitizeButton(byId.get(id)!, id, { ...structuredClone(primary), system: false }, colourIds, false))
  }
  return out
}

function sanitizeTable(rec: Record<string, unknown>, id: string, base: TableStyle, colourIds: ReadonlySet<string>, system: boolean): TableStyle {
  return {
    id,
    name: cleanName(rec.name, base.name),
    system,
    headerBg: ref(rec.headerBg, colourIds, base.headerBg),
    headerText: ref(rec.headerText, colourIds, base.headerText),
    rowBg: ref(rec.rowBg, colourIds, base.rowBg),
    stripeBg: ref(rec.stripeBg, colourIds, base.stripeBg),
    hoverBg: ref(rec.hoverBg, colourIds, base.hoverBg),
    borderColour: ref(rec.borderColour, colourIds, base.borderColour),
    borders: pick(rec.borders, BORDERS, base.borders),
    borderWidth: sanitizeNumber(rec.borderWidth, 0, 8, base.borderWidth),
    cellPaddingY: sanitizeNumber(rec.cellPaddingY, 0, 40, base.cellPaddingY),
    cellPaddingX: sanitizeNumber(rec.cellPaddingX, 0, 40, base.cellPaddingX),
    align: pick(rec.align, ALIGNS, base.align),
    radius: sanitizeNumber(rec.radius, 0, 40, base.radius),
    captionColour: ref(rec.captionColour, colourIds, base.captionColour),
    fontSize: sanitizeNumber(rec.fontSize, 10, 24, base.fontSize),
    responsive: pick(rec.responsive, RESPONSIVE, base.responsive),
  }
}

function sanitizeTables(input: unknown, colourIds: ReadonlySet<string>): TableStyle[] {
  if (!Array.isArray(input)) return structuredClone(DEFAULT_TABLES)
  const byId = new Map<string, Record<string, unknown>>()
  const order: string[] = []
  for (const raw of input) {
    const rec = asRecord(raw)
    const id = typeof rec.id === 'string' && SLUG.test(rec.id) ? rec.id : ''
    if (!id || byId.has(id)) continue
    byId.set(id, rec)
    if (id !== 'default') order.push(id)
  }
  const base = DEFAULT_TABLES[0]
  const defRec = byId.get('default')
  const out: TableStyle[] = [defRec ? sanitizeTable(defRec, 'default', base, colourIds, true) : structuredClone(base)]
  for (const id of order) {
    if (out.length >= LIMITS.tables) break
    const known = DEFAULT_TABLES.find((t) => t.id === id)
    out.push(sanitizeTable(byId.get(id)!, id, { ...structuredClone(known ?? base), system: false }, colourIds, false))
  }
  return out
}

const UNDERLINES = ['always', 'hover', 'never'] as const

/** Removes everything that could break out of a style block or load or run something. Case-insensitive, repeated until stable. */
export function sanitizeCustomCss(v: unknown): string {
  if (typeof v !== 'string') return ''
  let s = v.slice(0, LIMITS.customCss)
  const bad = /<|@import|expression\(|javascript:|behavior:|-moz-binding/gi
  for (let i = 0; i < 10; i += 1) {
    const next = s.replace(bad, '')
    if (next === s) break
    s = next
  }
  return s
}

/** Pasted Google map style JSON: kept only when it is an array of up to 40 style objects and at most 6000 characters. Re-serialised, so nothing else survives. */
export function sanitizeGoogleStyle(v: unknown): string {
  if (typeof v !== 'string' || v.length > 6000 || !v.trim()) return ''
  try {
    const data: unknown = JSON.parse(v)
    if (!Array.isArray(data) || data.length === 0 || data.length > 40) return ''
    const clean = data.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).map((x) => {
      const r = x as Record<string, unknown>
      return {
        ...(typeof r.featureType === 'string' && /^[a-z._]{1,60}$/.test(r.featureType) ? { featureType: r.featureType } : {}),
        ...(typeof r.elementType === 'string' && /^[a-z._]{1,60}$/.test(r.elementType) ? { elementType: r.elementType } : {}),
        stylers: (Array.isArray(r.stylers) ? r.stylers : []).slice(0, 8).flatMap((s): Array<Record<string, string | number | boolean>> => {
          if (!s || typeof s !== 'object') return []
          const [k, val] = Object.entries(s as Record<string, unknown>)[0] ?? []
          if (!k || !/^(color|hue|lightness|saturation|gamma|visibility|weight|invert_lightness)$/.test(k)) return []
          if (typeof val === 'string' && /^[#a-z0-9.]{1,12}$/i.test(val)) return [{ [k]: val }]
          if (typeof val === 'number' && Number.isFinite(val)) return [{ [k]: val }]
          if (typeof val === 'boolean') return [{ [k]: val }]
          return []
        }),
      }
    }).filter((x) => x.stylers.length > 0)
    return clean.length ? JSON.stringify(clean) : ''
  } catch {
    return ''
  }
}

/** Sanitises the globals block field by field. Missing or junk input gives the defaults. */
export function sanitizeGlobals(input: unknown, colourIds?: ReadonlySet<string>): ThemeGlobals {
  const ids = colourIds ?? new Set(DEFAULT_COLOURS.map((c) => c.id))
  const d = DEFAULT_GLOBALS
  const root = asRecord(input)
  const f = asRecord(root.forms)
  const l = asRecord(root.links)
  const im = asRecord(root.images)
  const c = asRecord(root.containers)
  const sc = asRecord(root.scales)
  const ch = asRecord(root.charts)
  const ef = asRecord(root.effects)
  const cal = asRecord(root.calendar)
  const ctl = asRecord(root.controls)
  const cmp = asRecord(root.components)
  const mp = asRecord(root.maps)
  const rawSeries = Array.isArray(ch.series) ? ch.series : []
  const bp = asRecord(root.breakpoints)
  const tablet = sanitizeNumber(bp.tablet, 600, 1280, d.breakpoints.tablet)
  let mobile = sanitizeNumber(bp.mobile, 320, 900, d.breakpoints.mobile)
  if (mobile >= tablet) mobile = Math.max(320, tablet - 1)
  return {
    forms: {
      fieldBg: ref(f.fieldBg, ids, d.forms.fieldBg),
      fieldText: ref(f.fieldText, ids, d.forms.fieldText),
      fieldBorder: ref(f.fieldBorder, ids, d.forms.fieldBorder),
      fieldBorderWidth: sanitizeNumber(f.fieldBorderWidth, 0, 6, d.forms.fieldBorderWidth),
      fieldRadius: sanitizeNumber(f.fieldRadius, 0, 40, d.forms.fieldRadius),
      fieldPaddingY: sanitizeNumber(f.fieldPaddingY, 4, 30, d.forms.fieldPaddingY),
      fieldPaddingX: sanitizeNumber(f.fieldPaddingX, 4, 30, d.forms.fieldPaddingX),
      fieldFontSize: sanitizeNumber(f.fieldFontSize, 12, 24, d.forms.fieldFontSize),
      focusBorder: ref(f.focusBorder, ids, d.forms.focusBorder),
      labelColour: ref(f.labelColour, ids, d.forms.labelColour),
      labelSize: sanitizeNumber(f.labelSize, 11, 20, d.forms.labelSize),
      labelWeight: Math.round(sanitizeNumber(f.labelWeight, 100, 900, d.forms.labelWeight) / 100) * 100,
      placeholderColour: ref(f.placeholderColour, ids, d.forms.placeholderColour),
      errorColour: ref(f.errorColour, ids, d.forms.errorColour),
    },
    links: {
      hoverColour: ref(l.hoverColour, ids, d.links.hoverColour),
      underline: pick(l.underline, UNDERLINES, d.links.underline),
    },
    images: {
      radius: sanitizeNumber(im.radius, 0, 999, d.images.radius),
      shadow: pick(im.shadow, SHADOWS, d.images.shadow),
      borderWidth: sanitizeNumber(im.borderWidth, 0, 8, d.images.borderWidth),
      borderColour: ref(im.borderColour, ids, d.images.borderColour),
    },
    containers: {
      maxWidth: sanitizeNumber(c.maxWidth, 640, 1920, d.containers.maxWidth),
      gapDesktop: sanitizeNumber(c.gapDesktop, 0, 120, d.containers.gapDesktop),
      gapTablet: sanitizeNumber(c.gapTablet, 0, 120, d.containers.gapTablet),
      gapMobile: sanitizeNumber(c.gapMobile, 0, 120, d.containers.gapMobile),
      sectionPaddingDesktop: sanitizeNumber(c.sectionPaddingDesktop, 0, 240, d.containers.sectionPaddingDesktop),
      sectionPaddingTablet: sanitizeNumber(c.sectionPaddingTablet, 0, 240, d.containers.sectionPaddingTablet),
      sectionPaddingMobile: sanitizeNumber(c.sectionPaddingMobile, 0, 240, d.containers.sectionPaddingMobile),
    },
    charts: {
      series: Array.from({ length: CHART_SERIES_SLOTS }, (_, i) => ref(rawSeries[i], ids, '')),
      gridColour: ref(ch.gridColour, ids, ''),
      tooltipBg: ref(ch.tooltipBg, ids, ''),
      tooltipText: ref(ch.tooltipText, ids, ''),
      radius: Math.round(sanitizeNumber(ch.radius, 0, 24, d.charts.radius)),
    },
    calendar: {
      accent: ref(cal.accent, ids, ''),
      text: ref(cal.text, ids, ''),
      background: ref(cal.background, ids, ''),
      todayBg: ref(cal.todayBg, ids, ''),
      chipBg: ref(cal.chipBg, ids, ''),
      borderColour: ref(cal.borderColour, ids, ''),
      radius: Math.round(sanitizeNumber(cal.radius, -1, 40, d.calendar.radius)),
    },
    controls: {
      accent: ref(ctl.accent, ids, ''),
      size: Math.round(sanitizeNumber(ctl.size, 0, 32, d.controls.size)),
    },
    components: {
      tabAccent: ref(cmp.tabAccent, ids, ''),
      badgeRadius: Math.round(sanitizeNumber(cmp.badgeRadius, -1, 999, d.components.badgeRadius)),
      alertRadius: Math.round(sanitizeNumber(cmp.alertRadius, -1, 999, d.components.alertRadius)),
      cardRadius: Math.round(sanitizeNumber(cmp.cardRadius, -1, 999, d.components.cardRadius)),
      cardShadow: pick(cmp.cardShadow, ['', 'none', 'soft', 'medium', 'strong'] as const, d.components.cardShadow),
      paginationBg: ref(cmp.paginationBg, ids, ''),
      paginationText: ref(cmp.paginationText, ids, ''),
    },
    maps: {
      markerColour: ref(mp.markerColour, ids, ''),
      style: pick(mp.style, ['', 'light', 'dark', 'grayscale', 'satellite', 'terrain'] as const, ''),
      markerSize: Math.round(sanitizeNumber(mp.markerSize, 14, 48, d.maps.markerSize)),
      markerImage: typeof mp.markerImage === 'string' && /^https:\/\/[^\s"'()<>\\]{1,500}$/.test(mp.markerImage.trim()) ? mp.markerImage.trim() : '',
      popupBg: ref(mp.popupBg, ids, ''),
      popupText: ref(mp.popupText, ids, ''),
      followDark: mp.followDark === true,
      googleStyle: sanitizeGoogleStyle(mp.googleStyle),
    },
    effects: {
      speed: Math.round(sanitizeNumber(ef.speed, 50, 200, d.effects.speed)),
      reducedMotion: pick(ef.reducedMotion, ['auto', 'always'] as const, d.effects.reducedMotion),
    },
    scales: {
      radiusSm: sanitizeNumber(sc.radiusSm, 0, 999, d.scales.radiusSm),
      radiusMd: sanitizeNumber(sc.radiusMd, 0, 999, d.scales.radiusMd),
      radiusLg: sanitizeNumber(sc.radiusLg, 0, 999, d.scales.radiusLg),
      spaceBase: sanitizeNumber(sc.spaceBase, 2, 16, d.scales.spaceBase),
    },
    breakpoints: { tablet, mobile },
    customCss: sanitizeCustomCss(root.customCss),
  }
}

/** Sanitises the design part shared by the live document and a preset. Any `presets` key is ignored. */
export function sanitizePresetData(input: unknown): ThemePresetData {
  const root = asRecord(input)
  const colours = sanitizeColours(root.colours)
  const colourIds = new Set(colours.map((c) => c.id))
  const tables = sanitizeTables(root.tables, colourIds)
  const wanted = typeof root.defaultTableId === 'string' ? root.defaultTableId : ''
  return {
    colours,
    typography: sanitizeTypography(root.typography, colourIds),
    buttons: sanitizeButtons(root.buttons, colourIds),
    tables,
    defaultTableId: tables.some((t) => t.id === wanted) ? wanted : 'default',
    globals: sanitizeGlobals(root.globals, colourIds),
  }
}

function sanitizePresets(input: unknown): ThemePreset[] {
  if (!Array.isArray(input)) return []
  const out: ThemePreset[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    if (out.length >= LIMITS.presets) break
    const rec = asRecord(raw)
    const id = sanitizeSlug(rec.id)
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push({ id, name: cleanName(rec.name, id), data: sanitizePresetData(rec.data) })
  }
  return out
}

const SIZE_UNITS = ['px', 'em', 'rem', 'vw'] as const

/** Validates one typography preset. Unset or invalid fields are left out. Same ranges as BlockStyle typography. */
function sanitizeTypePreset(rec: Record<string, unknown>, id: string): TypePreset {
  const out: TypePreset = { id, name: cleanName(rec.name, id) }
  const fam = rec.fontFamily
  if (typeof fam === 'string' && (fam === 'heading' || fam === 'body' || FONT_ID.test(fam))) out.fontFamily = fam
  if (typeof rec.fontSize === 'number' || typeof rec.fontSize === 'string') {
    const n = sanitizeNumber(rec.fontSize, 0.1, 400, 0)
    if (n > 0) out.fontSize = n
  }
  if (typeof rec.fontSizeUnit === 'string' && (SIZE_UNITS as readonly string[]).includes(rec.fontSizeUnit)) out.fontSizeUnit = rec.fontSizeUnit as TypePreset['fontSizeUnit']
  if (typeof rec.fontWeight === 'number' || typeof rec.fontWeight === 'string') {
    const n = sanitizeNumber(rec.fontWeight, 100, 900, 0)
    if (n > 0) out.fontWeight = Math.round(n / 100) * 100
  }
  if (typeof rec.lineHeight === 'number' || typeof rec.lineHeight === 'string') {
    const n = sanitizeNumber(rec.lineHeight, 0.5, 5, 0)
    if (n > 0) out.lineHeight = n
  }
  if ((typeof rec.letterSpacing === 'number' || typeof rec.letterSpacing === 'string') && String(rec.letterSpacing).trim() !== '') {
    const n = sanitizeNumber(rec.letterSpacing, -20, 50, Number.NaN)
    if (Number.isFinite(n)) out.letterSpacing = n
  }
  if (typeof rec.textTransform === 'string' && (TRANSFORMS as readonly string[]).includes(rec.textTransform)) out.textTransform = rec.textTransform as TextTransform
  return out
}

/** An absent or non-array value gives the seeds; an explicit empty array stays empty (the admin deleted them all). */
export function sanitizeTypePresets(input: unknown): TypePreset[] {
  if (!Array.isArray(input)) return structuredClone(DEFAULT_TYPE_PRESETS)
  const out: TypePreset[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    if (out.length >= LIMITS.typePresets) break
    const rec = asRecord(raw)
    const id = typeof rec.id === 'string' && SLUG.test(rec.id) ? rec.id : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(sanitizeTypePreset(rec, id))
  }
  return out
}

const CLASS_VALUE = /^[#a-zA-Z0-9 .,%()/_+-]{1,120}$/
const CLASS_KINDS: readonly ThemeClass['kind'][] = ['button', 'card', 'other']

/** One class declaration value: plain tokens only, no url(), no expression(), no quotes, braces or semicolons. */
export function sanitizeClassValue(v: unknown): string {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  if (typeof v !== 'string') return ''
  const s = v.trim()
  if (!CLASS_VALUE.test(s) || /url\(|expression\(|javascript:|@import/i.test(s)) return ''
  return s
}

/** Shared style classes. Absent or bad input gives []. Duplicate ids, bad ids and unknown properties are dropped. */
export function sanitizeThemeClasses(input: unknown): ThemeClass[] {
  if (!Array.isArray(input)) return []
  const out: ThemeClass[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    if (out.length >= LIMITS.classes) break
    const rec = asRecord(raw)
    const id = typeof rec.id === 'string' && SLUG.test(rec.id) ? rec.id : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const decl = asRecord(rec.declarations)
    const declarations: Partial<Record<ClassProp, string>> = {}
    let count = 0
    for (const prop of CLASS_PROPS) {
      if (count >= LIMITS.classDeclarations) break
      const value = sanitizeClassValue(decl[prop])
      if (value) {
        declarations[prop] = value
        count += 1
      }
    }
    const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim().slice(0, LIMITS.name) : id
    const kind = CLASS_KINDS.includes(rec.kind as ThemeClass['kind']) ? (rec.kind as ThemeClass['kind']) : 'other'
    out.push({ id, name, slug: id, kind, declarations })
  }
  return out
}

/** Rebuilds the whole document field by field. Never throws. */
export function sanitizeThemeStyles(input: unknown): ThemeStyles {
  try {
    const root = asRecord(input)
    return { version: 1, ...sanitizePresetData(root), presets: sanitizePresets(root.presets), typePresets: sanitizeTypePresets(root.typePresets), classes: sanitizeThemeClasses(root.classes) }
  } catch {
    return structuredClone({
      version: 1,
      colours: DEFAULT_COLOURS,
      typography: DEFAULT_TYPOGRAPHY,
      buttons: DEFAULT_BUTTONS,
      tables: DEFAULT_TABLES,
      defaultTableId: 'default',
      globals: DEFAULT_GLOBALS,
      presets: [],
      typePresets: DEFAULT_TYPE_PRESETS,
      classes: [],
    }) as ThemeStyles
  }
}
