// @vitest-environment node
// Email brand colours follow Theming until the owner picks their own.
import { describe, expect, it } from 'vitest'

import { BUILT_IN_EMAIL_COLOURS, brandFrom, DEFAULT_EMAIL_BRAND, dropUntouchedColours } from '@/features/email/design/brand'
import { renderEmailHtml } from '@/features/email/design'
import { brandFromStored, brandSettingsFromStored } from '@/features/email/designRender'
import { brandPatch, parseDesignSave } from '@/features/email/designerSave'
import { emailColoursFromTheme, themeColourToHex } from '@/features/email/themeColours'
import { renderAutoEmail } from '@/features/emailAutomations/blocks'
import { DEFAULT_COLOURS } from '@/features/themeStyles/types'
import { EmailBrand } from '@/globals/EmailBrand'

const set = (values: Record<string, string>) => ({ colours: DEFAULT_COLOURS.map((c) => ({ ...c, value: values[c.id] ?? c.value })) })
const theme = emailColoursFromTheme(set({ accent: '#aa3300', text: '#112233', background: '#eeeedd', surface: '#fffffa' }))

describe('email colours from the theme', () => {
  it('maps accent, text, background and surface', () => {
    expect(theme).toEqual({ accent: '#aa3300', textColor: '#112233', background: '#eeeedd', contentBackground: '#fffffa' })
  })

  it('turns every theme colour format into a plain hex, and refuses see-through ones', () => {
    expect(themeColourToHex('#ABC')).toBe('#aabbcc')
    expect(themeColourToHex('rgb(255, 0, 16)')).toBe('#ff0010')
    expect(themeColourToHex('rgb(100% 0% 0% / 1)')).toBe('#ff0000')
    expect(themeColourToHex('hsl(120, 100%, 50%)')).toBe('#00ff00')
    expect(themeColourToHex('rgba(0, 0, 0, 0.5)')).toBe('')
    expect(themeColourToHex('rgba(0 0 0 / 50%)')).toBe('')
    expect(themeColourToHex('red')).toBe('')
  })

  it('uses the built-in colour for one the theme cannot give', () => {
    expect(emailColoursFromTheme(set({ accent: 'rgba(0,0,0,0.2)' })).accent).toBe(BUILT_IN_EMAIL_COLOURS.accent)
  })
})

describe('following and overriding', () => {
  it('fills blank colours from the theme and keeps the owner colours', () => {
    const brand = brandFromStored({ accent: '#123456', textColor: null, background: '' }, theme)
    expect(brand).toMatchObject({ accent: '#123456', textColor: '#112233', background: '#eeeedd', contentBackground: '#fffffa' })
  })

  it('keeps the built-in look while no theme is saved', () => {
    expect(brandFromStored(null)).toEqual(DEFAULT_EMAIL_BRAND)
  })

  it('reads the four stored built-in colours as untouched, but not once one was changed', () => {
    expect(brandFromStored({ enabled: true, ...BUILT_IN_EMAIL_COLOURS }, theme)).toMatchObject({ enabled: true, ...theme })
    const changed = { ...BUILT_IN_EMAIL_COLOURS, accent: '#123456' }
    expect(brandFromStored(changed, theme)).toMatchObject(changed)
    expect(dropUntouchedColours(null)).toBeNull()
  })

  it('shows blank for a followed colour and saves it as null', () => {
    const settings = brandSettingsFromStored({ accent: '#123456' })
    expect(settings).toMatchObject({ accent: '#123456', textColor: '', background: '', contentBackground: '' })
    const parsed = parseDesignSave({ kind: 'brand', brand: settings })
    if (!parsed.ok || parsed.request.kind !== 'brand') throw new Error('expected a brand save')
    expect(brandPatch(parsed.request.brand, null)).toMatchObject({ accent: '#123456', textColor: null, background: null, contentBackground: null })
  })

  it('stores no colour by default from the settings form', () => {
    const named = EmailBrand.fields as { name?: string; defaultValue?: unknown }[]
    for (const key of Object.keys(BUILT_IN_EMAIL_COLOURS)) expect(named.find((f) => f.name === key)?.defaultValue).toBeUndefined()
  })
})

describe('dark themes stay readable', () => {
  const dark = brandFrom({ footerText: 'Bye' }, { accent: '#88aaff', textColor: '#f5f5f5', background: '#101014', contentBackground: '#1d1f29' })

  it('draws small print in the text colour on a dark panel and grey on a light one', () => {
    expect(renderEmailHtml([], dark)).toContain('color:#f5f5f5;">Bye')
    expect(renderEmailHtml([], { ...DEFAULT_EMAIL_BRAND, footerText: 'Bye' })).toContain('color:#666666;">Bye')
  })

  it('switches light text to dark on a light table header or section', () => {
    const out = renderAutoEmail(
      [
        { type: 'table', header: true, borderColor: '#dddddd', headerBackground: '#f4f4f4', rows: [['Head'], ['Cell']] },
        { type: 'section', background: '#f7f7f7', padding: 8, children: [{ type: 'text', text: 'Boxed', align: 'left' }] },
      ],
      dark,
    )
    expect(out).toMatch(/<th[^>]*color:#111111;[^>]*>Head/)
    expect(out).toMatch(/<td[^>]*color:#f5f5f5;[^>]*>Cell/)
    expect(out).toMatch(/<p[^>]*color:#111111;[^>]*>Boxed/)
  })
})
