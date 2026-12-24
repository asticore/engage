// @vitest-environment node
/**
 * Admin accent from a brand colour (src/features/themeStyles/adminAccent.ts): the contrast check per theme,
 * non-hex colours, the light and dark split, and the CSS selectors the admin layout emits.
 */
import { describe, expect, it } from 'vitest'

import { adminAccentCheck, adminAccentCss, adminAccentOptions } from '@/features/themeStyles/adminAccent'
import type { ThemeColour } from '@/features/themeStyles/types'

const colour = (value: string, darkValue = '', id = 'brand', system = false): ThemeColour => ({ id, name: 'Brand', value, darkValue, system })

describe('adminAccentCheck', () => {
  it('passes both themes for a colour with good contrast on light and dark', () => {
    expect(adminAccentCheck(colour('#2e3192', '#7fd3ff'))).toEqual({ light: true, dark: true })
  })

  it('fails both themes for a mid grey that is under 4.5:1 everywhere', () => {
    expect(adminAccentCheck(colour('#8c8c8c'))).toEqual({ light: false, dark: false })
  })

  it('passes light and fails dark when dark has no darkValue and the light colour is too dark for the dark card', () => {
    expect(adminAccentCheck(colour('#2e3192'))).toEqual({ light: true, dark: false })
  })

  it('fails light and passes dark for a bright colour, so the split never leaks', () => {
    expect(adminAccentCheck(colour('#00a9ff'))).toEqual({ light: false, dark: true })
  })

  it('uses darkValue for dark only', () => {
    expect(adminAccentCheck(colour('#00a9ff', '#2e3192'))).toEqual({ light: false, dark: false })
    expect(adminAccentCheck(colour('#2e3192', '#7fd3ff'))).toEqual({ light: true, dark: true })
  })

  it('treats a missing colour as failing both themes', () => {
    expect(adminAccentCheck(null)).toEqual({ light: false, dark: false })
  })
})

describe('non-hex colours', () => {
  it.each(['rgb(46, 49, 146)', 'hsl(237 56% 40%)', '@accent', 'navy', '#2e31', '', 'javascript:alert(1)', '#2e3192; } body { color: red'])(
    'fails for %j',
    (value) => {
      expect(adminAccentCheck(colour(value, value))).toEqual({ light: false, dark: false })
      expect(adminAccentCss(colour(value, value))).toBe('')
    },
  )
})

describe('adminAccentCss', () => {
  it('emits nothing for no pick or a failing pick', () => {
    expect(adminAccentCss(null)).toBe('')
    expect(adminAccentCss(colour('#8c8c8c'))).toBe('')
  })

  it('emits light selectors only when light passes, and never the dark selectors', () => {
    const css = adminAccentCss(colour('#2e3192'))
    expect(css).toContain(":root:root[data-theme='light']{--ac-accent:#2e3192;--ac-accent-contrast:#ffffff;}")
    expect(css).toContain('@media not (prefers-color-scheme: dark){:root:root:not([data-theme]){--ac-accent:#2e3192;--ac-accent-contrast:#ffffff;}}')
    expect(css).not.toContain("[data-theme='dark']")
    expect(css).not.toContain("not([data-theme='light'])")
  })

  it('emits dark selectors only when dark passes, using darkValue and the dark text colour', () => {
    const css = adminAccentCss(colour('#00a9ff', '#7fd3ff'))
    expect(css).toContain(":root:root[data-theme='dark']{--ac-accent:#7fd3ff;--ac-accent-contrast:#0f0f14;}")
    expect(css).toContain("@media (prefers-color-scheme: dark){:root:root:not([data-theme='light']){--ac-accent:#7fd3ff;--ac-accent-contrast:#0f0f14;}}")
    expect(css).not.toContain(":root:root[data-theme='light']")
    expect(css).not.toContain('not([data-theme]){')
  })

  it('emits both themes with their own values when both pass', () => {
    const css = adminAccentCss(colour('#2e3192', '#7fd3ff'))
    expect(css).toContain("[data-theme='light']{--ac-accent:#2e3192")
    expect(css).toContain("[data-theme='dark']{--ac-accent:#7fd3ff")
  })

  it('writes the normalised hex, never the raw text', () => {
    const css = adminAccentCss(colour('#2E3192'))
    expect(css).toContain('--ac-accent:#2e3192;')
    expect(css).not.toMatch(/[A-Z]/)
  })

  it('selectors out-rank the custom.css theme rules they must beat', () => {
    // custom.css: [data-theme='dark'] is (0,1,0) and :root:not([data-theme='light']) is (0,2,0). Ours are (0,3,0).
    const css = adminAccentCss(colour('#2e3192', '#7fd3ff'))
    const selectors = [...css.matchAll(/([^{}]+)\{--ac-accent:/g)].map((m) => m[1]!.replace(/^@media[^{]*\{/, '').trim())
    expect(selectors).toHaveLength(4)
    for (const selector of selectors) expect((selector.match(/:root/g) ?? []).length).toBe(2)
  })
})

describe('adminAccentOptions', () => {
  it('offers primary, secondary and accent first, then custom colours, and no other system colour', () => {
    const colours: ThemeColour[] = [
      colour('#1f2230', '#f5f3f5', 'primary', true),
      colour('#6b6f7e', '', 'secondary', true),
      colour('#1f2230', '#f5f3f5', 'text', true),
      colour('#2e3192', '', 'accent', true),
      colour('#ff0000', '', 'promo'),
      colour('#00ff00', '', 'leaf'),
    ]
    expect(adminAccentOptions(colours).map((c) => c.id)).toEqual(['primary', 'secondary', 'accent', 'promo', 'leaf'])
  })
})
