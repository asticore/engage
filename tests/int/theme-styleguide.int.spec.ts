// @vitest-environment node
import { deflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { adminUploadRefusal } from '@/features/forms/origin'
import { applyClonedTheme, extractThemeFromText } from '@/features/themeStyles/cloneSite'
import { parseAiStyleGuide, parseStyleGuideText, pdfToText } from '@/features/themeStyles/styleGuide'
import { sanitizeThemeStyles } from '@/features/themeStyles/sanitize'

const master = sanitizeThemeStyles(null)

describe('clone a site: extras', () => {
  const css = `body{font-size:17px;color:#222222;background:#fafafa}h1{font-size:3rem}h2{font-size:36px}a{color:#0057b8}
.btn{padding:10px 24px;border-radius:6px}input{border:2px solid #ccc;border-radius:4px}
.a{color:#e63946}.b{color:#2a9d8f}.c{color:#f4a261}.d{color:#457b9d}.e{color:#8338ec}`
  it('reads the type scale, button padding, link colour, field look and chart colours', () => {
    const t = extractThemeFromText(css)
    expect(t.typeScale).toMatchObject({ h1: 48, h2: 36, body: 17 })
    expect(t.button).toEqual({ paddingY: 10, paddingX: 24 })
    expect(t.linkColour).toBe('#0057b8')
    expect(t.field).toEqual({ borderWidth: 2, radius: 4 })
    expect(t.charts!.length).toBeGreaterThanOrEqual(3)
  })
  it('ignores heading sizes set by one component or a flat reset', () => {
    expect(extractThemeFromText('.card h1{font-size:19px}h1{font-size:40px}.card h2{font-size:21px}').typeScale).toEqual({ h1: 40 })
    expect(extractThemeFromText('body{font-size:16px}h1,h2,h3{font-size:19px}').typeScale).toEqual({ body: 16 })
  })
  it('applies only the ticked groups', () => {
    const t = extractThemeFromText(css)
    const only = applyClonedTheme(master, t, { colours: [], radius: false, typeScale: true })
    expect(only.typography.find((x) => x.id === 'h1')!.size).toBe(48)
    expect(only.buttons[0].paddingX).toBe(master.buttons[0].paddingX)
    const all = applyClonedTheme(master, t, { colours: [], radius: false, button: true, links: true, fields: true, charts: true })
    expect(all.buttons[0].paddingX).toBe(24)
    expect(all.typography.find((x) => x.id === 'link')!.colour).toBe('#0057b8')
    expect(all.globals.forms.fieldBorderWidth).toBe(2)
    expect(all.globals.charts.series[0]).toMatch(/^#/)
  })
})

describe('style guide upload guard', () => {
  const upload = (origin?: string, body: BodyInit = new FormData()) =>
    new Request('https://site.test/api/admin-theme-styleguide', { method: 'POST', body, headers: origin ? { origin } : {} })
  it('accepts a form upload from this site only', () => {
    expect(adminUploadRefusal(upload('https://site.test'))).toBeNull()
    expect(adminUploadRefusal(upload('https://evil.test'))).toMatch(/Cross-site/)
    expect(adminUploadRefusal(upload())).toMatch(/Cross-site/)
    expect(adminUploadRefusal(upload('https://site.test', '{}'))).toMatch(/form upload/)
  })
})

describe('style guide parsing', () => {
  it('reads labelled colours and fonts', () => {
    const t = parseStyleGuideText('Brand colours\nPrimary: #1A2B3C\nAccent - #FF6600\nBackground #F8F8F8\nSuccess: #2E7D32\n\nHeading font: Playfair Display\nBody font: Inter\n')
    const by = Object.fromEntries(t.colours.map((c) => [c.id, c.value]))
    expect(by).toMatchObject({ primary: '#1a2b3c', accent: '#ff6600', background: '#f8f8f8', success: '#2e7d32' })
    expect(t.headingFont).toBe('Playfair Display')
    expect(t.bodyFont).toBe('Inter')
  })
  it('reads text out of a deflated PDF stream', async () => {
    const content = deflateSync(Buffer.from('BT (Primary: #0A84FF) Tj [(Accent: ) 3 (#FF2D55)] TJ ET'))
    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n'), content, Buffer.from('\nendstream\nendobj\n')])
    const text = await pdfToText(new Uint8Array(pdf))
    expect(parseStyleGuideText(text).colours.find((c) => c.id === 'primary')?.value).toBe('#0a84ff')
  })
  it('keeps only valid values from an AI reply', () => {
    const t = parseAiStyleGuide('Here: {"colours":{"primary":"#112233","accent":"javascript:x","bogus":"#ffffff"},"headingFont":"Lora","bodyFont":"x;y"}')!
    expect(t.colours).toEqual([{ id: 'primary', label: 'Primary', value: '#112233', uses: 1 }])
    expect(t.headingFont).toBe('Lora')
    expect(t.bodyFont).toBe('')
    expect(parseAiStyleGuide('no json')).toBeNull()
  })
})
