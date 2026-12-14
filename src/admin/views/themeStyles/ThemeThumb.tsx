'use client'

import type { ThemePresetData } from '@/features/themeStyles/types'

import { resolveColour } from './editorLogic'

/** A small drawing of a theme: page colour, heading, button, link and a colour strip. No iframe, so many fit on a screen. */
export function ThemeThumb({ data, label }: { data: ThemePresetData; label?: string }) {
  const c = (id: string) => resolveColour(`@${id}`, data.colours) || 'transparent'
  const btn = data.buttons[0]
  const radius = Math.min(btn?.radius ?? 6, 18)
  const card = data.globals.components.cardRadius >= 0 ? Math.min(data.globals.components.cardRadius, 18) : 8
  return (
    <div className="ts-thumb" role="img" aria-label={label ?? 'Theme preview'} style={{ background: c('background'), color: c('text'), borderColor: c('border'), borderRadius: card }}>
      <div className="ts-thumb__strip">
        {['primary', 'secondary', 'accent', 'surface', 'success', 'error'].map((id) => (
          <span key={id} style={{ background: c(id) }} />
        ))}
      </div>
      <b className="ts-thumb__h">Heading</b>
      <div className="ts-thumb__row">
        <span className="ts-thumb__btn" style={{ background: btn?.bg?.startsWith('@') ? c(btn.bg.slice(1)) : btn?.bg || c('primary'), color: btn?.text?.startsWith('@') ? c(btn.text.slice(1)) : btn?.text, border: `1px solid ${btn?.borderColour?.startsWith('@') ? c(btn.borderColour.slice(1)) : btn?.borderColour || c('primary')}`, borderRadius: radius }}>Button</span>
        <span style={{ color: c('accent'), textDecoration: 'underline' }}>Link</span>
      </div>
      <div className="ts-thumb__card" style={{ background: c('surface'), borderColor: c('border'), borderRadius: Math.min(card, 10) }}>Card</div>
    </div>
  )
}
