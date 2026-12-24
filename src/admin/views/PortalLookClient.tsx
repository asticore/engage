'use client'

import { useState } from 'react'

import { isEmptyOverrides, NO_THEME_OVERRIDES, sanitizeThemeOverrides, type ThemeOverrides } from '@/features/themeStyles/inherit'
import type { ThemeColour } from '@/features/themeStyles/types'
import './themeStyles/themeStyles.css'

export type PortalFont = { id: string; label: string }

type Props = { colours: ThemeColour[]; headingFonts: PortalFont[]; bodyFonts: PortalFont[]; initial: ThemeOverrides }

const HEX6 = /^#[0-9a-f]{6}$/i

/** The customer portal's own look. Every field left blank follows the website theme, now and when the theme changes. */
export function PortalLookClient({ colours, headingFonts, bodyFonts, initial }: Props) {
  const [look, setLook] = useState<ThemeOverrides>(initial)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const change = (next: ThemeOverrides) => {
    setLook(next)
    setMessage(null)
  }

  const setColour = (id: string, key: 'value' | 'darkValue', value: string) => {
    const entry = { ...look.colours[id] }
    if (value) entry[key] = value
    else delete entry[key]
    const next = { ...look.colours }
    if (entry.value || entry.darkValue) next[id] = entry
    else delete next[id]
    change({ ...look, colours: next })
  }

  const save = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const response = await fetch('/api/admin-portal-look', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ overrides: look }) })
      const body = (await response.json().catch((): null => null)) as { ok?: boolean; error?: string; overrides?: unknown } | null
      if (!response.ok || !body?.ok) setMessage({ ok: false, text: body?.error ?? 'The portal look could not be saved. Try again.' })
      else {
        setLook(sanitizeThemeOverrides(body.overrides))
        setMessage({ ok: true, text: 'Saved. The portal can take a minute to show the change.' })
      }
    } catch {
      setMessage({ ok: false, text: 'The portal look could not be saved. Try again.' })
    }
    setBusy(false)
  }

  const colourInput = (colour: ThemeColour, key: 'value' | 'darkValue') => {
    const own = look.colours[colour.id]?.[key] ?? ''
    const website = (key === 'darkValue' ? colour.darkValue || colour.value : colour.value) || ''
    const label = `${colour.name}, ${key === 'darkValue' ? 'dark mode' : 'light mode'}`
    const swatch = [own, website].find((value) => HEX6.test(value)) ?? '#000000'
    return (
      <div className="ts-inline">
        <input type="color" className="ts-color" aria-label={`Pick ${label}`} value={swatch} onChange={(event) => setColour(colour.id, key, event.target.value)} />
        <input type="text" className="ts-input ts-input--mono" style={{ width: 110 }} aria-label={label} value={own} placeholder={website} onChange={(event) => setColour(colour.id, key, event.target.value.trim())} />
      </div>
    )
  }

  const fontSelect = (label: string, key: 'headingFont' | 'bodyFont', fonts: PortalFont[]) => (
    <label className="ts-field">
      <span className="ts-label">{label}</span>
      <select className="ts-input" value={look[key]} onChange={(event) => change({ ...look, [key]: event.target.value })}>
        <option value="">Same as website</option>
        {fonts.map((font) => (
          <option key={font.id} value={font.id}>{font.label}</option>
        ))}
      </select>
    </label>
  )

  const radiusInput = (label: string, key: 'buttonRadius' | 'fieldRadius') => (
    <label className="ts-field">
      <span className="ts-label">{label}</span>
      <input type="number" className="ts-input" min={0} max={64} placeholder="Same as website" value={look[key] ?? ''} onChange={(event) => change({ ...look, [key]: event.target.value === '' ? null : Number(event.target.value) })} />
    </label>
  )

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <h1>Portal look</h1>
      <p className="ts-help">
        These apply to the customer portal only: account pages, sign-in and course lessons, with the header and footer around them. The website keeps its own theme. A blank field follows the website.
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table className="ts-table">
          <thead>
            <tr>
              <th scope="col" align="left">Colour</th>
              <th scope="col" align="left">Light mode</th>
              <th scope="col" align="left">Dark mode</th>
            </tr>
          </thead>
          <tbody>
            {colours.map((colour) => (
              <tr key={colour.id}>
                <th scope="row" align="left">{colour.name}</th>
                <td>{colourInput(colour, 'value')}</td>
                <td>{colourInput(colour, 'darkValue')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {fontSelect('Heading font', 'headingFont', headingFonts)}
        {fontSelect('Body font', 'bodyFont', bodyFonts)}
        {radiusInput('Button corners (px)', 'buttonRadius')}
        {radiusInput('Form field corners (px)', 'fieldRadius')}
      </div>
      <p className="ts-help">Install more fonts under Theme, Installed fonts and basic look.</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn btn--style-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving...' : 'Save portal look'}</button>
        <button type="button" className="btn btn--style-secondary" disabled={busy || isEmptyOverrides(look)} onClick={() => change(NO_THEME_OVERRIDES)}>Use the website look</button>
      </div>
      {message && <p role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
    </div>
  )
}
