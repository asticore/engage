import { ToastHost } from '@/admin/ui/ToastHost'
import { createElement as h } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { PortalLookClient } from '@/admin/views/PortalLookClient'
import { NO_THEME_OVERRIDES } from '@/features/themeStyles/inherit'
import { buildPortalLookCss } from '@/features/themeStyles/portalLook'
import { sanitizeThemeStyles } from '@/features/themeStyles/sanitize'

describe('buildPortalLookCss', () => {
  it('is empty when the portal follows the website', () => {
    expect(buildPortalLookCss(NO_THEME_OVERRIDES)).toBe('')
  })

  it('sets only what was changed, with the older variable names', () => {
    const css = buildPortalLookCss({ ...NO_THEME_OVERRIDES, colours: { primary: { value: '#112233', darkValue: '#eeeeee' }, custom: { value: '#445566' } } })
    expect(css).toBe(':root{--eg-c-primary:#112233;--color-ink:var(--eg-c-primary);--eg-c-custom:#445566;}\n[data-theme="dark"]{--eg-c-primary:#eeeeee;}')
  })

  it('sets fonts and corners, and zero counts as a value', () => {
    const css = buildPortalLookCss({ ...NO_THEME_OVERRIDES, buttonRadius: 0, fieldRadius: 6 }, { heading: "'Lora', serif" })
    expect(css).toContain("--font-display:'Lora', serif;")
    expect(css).toContain('.btn.btn.btn{border-radius:0px}')
    expect(css).toContain('border-radius:6px')
    expect(css).not.toContain('--font-body')
  })

  it('drops anything that is not a colour, so a value cannot break out of the style tag', () => {
    const css = buildPortalLookCss({ ...NO_THEME_OVERRIDES, colours: { primary: { value: 'red}</style><script>' }, 'x;y': { value: '#111111' }, text: { value: '@primary' } } })
    expect(css).toBe('')
  })
})

describe('Portal look screen', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })
  it('saves only the changed values and can go back to the website look', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => new Response(JSON.stringify({ ok: true, overrides: JSON.parse(String(init.body)).overrides })))
    vi.stubGlobal('fetch', fetchMock)
    const colours = sanitizeThemeStyles(null).colours.filter((c) => c.system)
    const primary = colours.find((c) => c.id === 'primary')!
    render(h(ToastHost))
    render(h(PortalLookClient, { colours, headingFonts: [{ id: 'opensans', label: 'Open Sans' }], bodyFonts: [], initial: NO_THEME_OVERRIDES }))
    fireEvent.change(screen.getByLabelText(`${primary.name}, light mode`), { target: { value: '#123456' } })
    fireEvent.click(screen.getByText('Save portal look'))
    expect(await screen.findByText(/^Saved\. The portal/)).toBeTruthy()
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).overrides).toEqual({ ...NO_THEME_OVERRIDES, colours: { primary: { value: '#123456' } } })
    fireEvent.click(screen.getByText('Use the website look'))
    expect((screen.getByLabelText(`${primary.name}, light mode`) as HTMLInputElement).value).toBe('')
  })
})
