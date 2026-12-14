// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { applyMood, buildQuickTheme, contrastReport, DEFAULT_QUICK, fixContrast, randomPalette, resolvePair, variations } from '@/admin/views/themeStyles/quickTheme'
import { toBootstrapScss, toShineCss, toThemeCss } from '@/admin/views/themeStyles/themeExport'
import { applyPresetData } from '@/admin/views/themeStyles/editorLogic'
import { sanitizeThemeStyles } from '@/features/themeStyles/sanitize'

const master = sanitizeThemeStyles(null)

describe('quick theme generator', () => {
  it('is deterministic and survives sanitising unchanged in shape', () => {
    const a = buildQuickTheme(DEFAULT_QUICK)
    expect(buildQuickTheme(DEFAULT_QUICK)).toEqual(a)
    const styles = sanitizeThemeStyles(applyPresetData(master, a))
    expect(styles.buttons[0].radius).toBe(6)
    expect(styles.globals.components.cardShadow).toBe('soft')
  })
  it('every generated palette passes AA in light and dark', () => {
    for (const v of variations(DEFAULT_QUICK, 'seed', 8)) {
      const rows = contrastReport({ colours: v.data.colours })
      expect(rows.filter((r) => !r.pass)).toEqual([])
    }
  })
  it('fixes a failing palette to AA', () => {
    const d = buildQuickTheme({ ...DEFAULT_QUICK, brand: '#ffe066' })
    expect(contrastReport({ colours: d.colours }).every((r) => r.pass)).toBe(true)
    const bad = structuredClone(master.colours)
    bad.find((c) => c.id === 'secondary')!.value = '#cccccc'
    const data = { ...buildQuickTheme(DEFAULT_QUICK), colours: bad }
    expect(fixContrast(data).length).toBeGreaterThan(0)
  })
  it('locks keep a colour while regenerating', () => {
    const p = randomPalette('x', { brand: '#112233', accent: '#445566' }, { brand: true })
    expect(p.brand).toBe('#112233')
    expect(p.accent).not.toBe('#445566')
  })
  it('options reach the theme', () => {
    const d = buildQuickTheme({ ...DEFAULT_QUICK, corner: 'pill', density: 'compact', shadow: 'bold', buttons: 'outline', textSize: 'large', mode: 'light' })
    expect(d.buttons[0].radius).toBe(999)
    expect(d.buttons[0].bg).toBe('transparent')
    expect(d.buttons[0].shadow).toBe('medium')
    expect(d.globals.forms.fieldPaddingY).toBeLessThan(12)
    expect(d.typography.find((t) => t.id === 'h1')!.size).toBeGreaterThan(56)
    expect(d.colours.every((c) => c.darkValue === '')).toBe(true)
  })
  it('moods set several options and curated pairs need installed fonts', () => {
    expect(applyMood(DEFAULT_QUICK, 'playful').corner).toBe('pill')
    expect(resolvePair('modern', [])).toBeNull()
    expect(resolvePair('modern', [{ id: 'f1', label: 'Inter (sans-serif)' }])).toEqual({ headingFont: 'f1', bodyFont: 'f1' })
  })
})

describe('theme export', () => {
  it('writes css variables, Shine tokens and Bootstrap variables', () => {
    expect(toThemeCss(master)).toContain('--eg-c-primary: #1f2230;')
    expect(toThemeCss(master)).toContain('[data-theme="dark"]')
    expect(toShineCss(master)).toContain('--sh-danger: #a3352a;')
    const scss = toBootstrapScss(master)
    expect(scss).toContain('$primary: #1f2230;')
    expect(scss).toContain('$font-size-base: 1.000rem;')
  })
})
