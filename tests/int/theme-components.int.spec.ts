// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { buildThemeStylesCss } from '@/features/themeStyles/css'
import { sanitizeThemeStyles } from '@/features/themeStyles/sanitize'

const base = sanitizeThemeStyles(null)
const css = (mutate?: (s: ReturnType<typeof sanitizeThemeStyles>) => void) => {
  const s = structuredClone(base)
  mutate?.(s)
  return buildThemeStylesCss(s, { saved: true })
}

describe('theme coverage: calendar, choice controls and components', () => {
  it('emits no calendar, control or component rules for an untouched theme', () => {
    const out = css()
    expect(out).not.toContain('--eg-cal-')
    expect(out).not.toContain('accent-color')
    expect(out).not.toContain('.badge{')
    expect(out).not.toContain('.card{')
  })

  it('emits the calendar variables only for values that were set', () => {
    const out = css((s) => {
      s.globals.calendar.accent = '@success'
      s.globals.calendar.radius = 12
    })
    expect(out).toContain('--eg-cal-accent:var(--eg-c-success);')
    expect(out).toContain('--eg-cal-radius:12px;')
    expect(out).not.toContain('--eg-cal-today')
  })

  it('styles checkboxes and radios from the accent and size', () => {
    const out = css((s) => {
      s.globals.controls.accent = '#ff0000'
      s.globals.controls.size = 20
    })
    expect(out).toContain('accent-color:#ff0000;')
    expect(out).toContain('width:20px;height:20px;')
  })

  it('falls back to the form focus colour for the control accent', () => {
    const out = css((s) => {
      s.globals.controls.size = 18
    })
    expect(out).toContain('accent-color:var(--eg-c-accent);')
  })

  it('emits component radii, card shadow and pagination colours', () => {
    const out = css((s) => {
      s.globals.components.badgeRadius = 999
      s.globals.components.alertRadius = 0
      s.globals.components.cardRadius = 16
      s.globals.components.cardShadow = 'soft'
      s.globals.components.paginationBg = '@primary'
      s.globals.components.tabAccent = '@accent'
    })
    expect(out).toContain('.badge{border-radius:999px}')
    expect(out).toContain('.alert{border-radius:0px}')
    expect(out).toContain('.card{border-radius:16px;box-shadow:')
    expect(out).toContain('.pagination [aria-current="page"]{background:var(--eg-c-primary);')
    expect(out).toContain('--eg-tab-accent:var(--eg-c-accent);')
  })

  it('maps the Shine tokens to the theme colours', () => {
    const out = css()
    expect(out).toContain('--sh-primary:var(--eg-c-primary);')
    expect(out).toContain('--sh-danger:var(--eg-c-error);')
    expect(buildThemeStylesCss(base, { saved: false })).not.toContain('--sh-primary')
  })

  it('applies field styles to inputs outside a form and keeps focus rules on every selector', () => {
    const out = css()
    expect(out).toContain('input.input')
    expect(out).toMatch(/\.w66-qty\):focus\{border-color/)
  })

  it('drops junk values', () => {
    const s = sanitizeThemeStyles({ globals: { calendar: { accent: 'red; x', radius: 9999 }, components: { cardShadow: 'huge', badgeRadius: -50 } } })
    expect(s.globals.calendar.accent).toBe('')
    expect(s.globals.calendar.radius).toBe(40)
    expect(s.globals.components.cardShadow).toBe('')
    expect(s.globals.components.badgeRadius).toBe(-1)
  })
})
