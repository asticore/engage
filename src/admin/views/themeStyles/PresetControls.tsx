'use client'

import { appConfirm } from '@/admin/components/AppDialog'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useEffect, useState } from 'react'

import { STARTER_PRESETS } from '@/features/themeStyles/presets'
import { rememberSuggestedEffect } from '@/features/effects/suggested'
import { formatReasons, generateTheme, STYLE_CARDS, type FontChoice } from '@/features/themeStyles/styleCards'
import { LIMITS, type ThemePreset, type ThemeStyles } from '@/features/themeStyles/types'

import { addPreset, applyPresetData, snapshotData, deletePreset, renamePreset, resolveColour, uniqueSlug } from './editorLogic'
import { StyleThumb } from './StyleThumb'
import { ThemeThumb } from './ThemeThumb'
import { TextField } from './fields'

type Props = { styles: ThemeStyles; /** The theme as last saved (the live one). */ live?: ThemeStyles; onChange: (next: ThemeStyles) => void; onNotice: (text: string) => void }

const STRIP_IDS = ['primary', 'secondary', 'accent', 'background', 'surface', 'text'] as const

function ColourStrip({ preset }: { preset: ThemePreset }) {
  const tt = useAdminT()
  return (
    <div className="ts-strip" role="img" aria-label={tt('aria.coloursIn', { name: preset.name })}>
      {STRIP_IDS.map((id) => (
        <span key={id} style={{ background: resolveColour(`@${id}`, preset.data.colours) || 'transparent' }} />
      ))}
    </div>
  )
}

/** Presets tab: starter presets plus the admin's saved snapshots. Applying only changes the editor until Save. */
export function PresetControls({ styles, live, onChange, onNotice }: Props) {
  const [pair, setPair] = useState<string[]>([])
  const liveJson = live ? JSON.stringify(snapshotData(live)) : ''
  const tt = useAdminT()
  const [name, setName] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [picks, setPicks] = useState<string[]>([])
  const [shuffle, setShuffle] = useState(0)
  const [seed, setSeed] = useState('my site')
  const [fonts, setFonts] = useState<FontChoice[]>([])
  // Fonts installed in Site fonts: the generator may only name these. A failed load just leaves the theme's own fonts.
  useEffect(() => {
    let live = true
    fetch('/api/editor-fonts', { credentials: 'include' })
      .then(async (res): Promise<FontChoice[]> => ((await res.json().catch((): object => ({}))) as { fonts?: FontChoice[] }).fonts ?? [])
      .then((list) => live && setFonts(list.filter((f) => typeof f.id === 'string' && typeof f.family === 'string')))
      .catch((): void => undefined)
    return () => {
      live = false
    }
  }, [])
  const generated = picks.length > 0 ? generateTheme(picks, `${seed}#${shuffle}`, fonts) : null
  const cardText = (id: string, part: 'name' | 'look' | 'suits') => tt(`themeStyle.${id}.${part}` as never)
  const saved = styles.presets ?? []
  const atLimit = saved.length >= LIMITS.presets
  const nextId = name.trim() ? uniqueSlug(name, saved.map((p) => p.id)) : ''

  const apply = async (preset: ThemePreset) => {
    if (!(await appConfirm(`Apply "${preset.name}"? This replaces your current colours, text, buttons, tables, layout and forms. It is not saved until you choose Save changes.`, { danger: true }))) return
    onChange(applyPresetData(styles, preset.data))
    onNotice(`"${preset.name}" applied to the editor. Review it, then choose Save changes.`)
  }

  return (
    <div className="ts-list">
      <section aria-label={tt('ps.lit.starter_presets')}>
        <h3 className="ts-section">{tt('ps.lit.starter_presets')}</h3>
        <div className="ts-cards">
          {STARTER_PRESETS.map((preset) => (
            <div key={preset.id} className="ts-item">
              <h4 className="ts-item__title">{preset.name}</h4>
              <ColourStrip preset={preset} />
              <div><button type="button" className="ts-btn" aria-label={tt('aria.apply', { name: preset.name })} onClick={() => apply(preset)}>{tt('ps.lit.apply')}</button></div>
            </div>
          ))}
        </div>
      </section>

      <section aria-label={tt('themeStyle.title')}>
        <h3 className="ts-section">{tt('themeStyle.title')}</h3>
        <p className="text-muted">{tt('themeStyle.help')}</p>
        <div className="ts-cards">
          {STYLE_CARDS.map((card) => {
            const on = picks.includes(card.id)
            return (
              <label key={card.id} className="ts-item">
                <StyleThumb card={card} />
                <h4 className="ts-item__title"><input type="checkbox" checked={on} onChange={() => setPicks(on ? picks.filter((x) => x !== card.id) : [...picks, card.id])} /> {cardText(card.id, 'name')}</h4>
                <p className="text-muted">{cardText(card.id, 'look')}</p>
                {on ? <p>{cardText(card.id, 'suits')}</p> : null}
              </label>
            )
          })}
        </div>
        {generated ? (
          <div className="stack">
            <div className="ts-strip" role="img" aria-label={tt('themeStyle.colours')}>
              {STRIP_IDS.map((id) => (
                <span key={id} style={{ background: resolveColour(`@${id}`, generated.data.colours) || 'transparent' }} />
              ))}
            </div>
            <ul>
              {formatReasons(generated.reasonItems, (key) => tt(key as never)).map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
            <div className="ts-inline">
              <label>{tt('themeStyle.unique')} <input className="ts-input" value={seed} onChange={(e) => setSeed(e.target.value)} /></label>
              <button type="button" className="ts-btn" onClick={() => setShuffle(shuffle + 1)}>{tt('themeStyle.shuffle')}</button>
              <button
                type="button"
                className="ts-btn"
                onClick={async () => {
                  if (!(await appConfirm(tt('themeStyle.confirm'), { danger: true }))) return
                  onChange(applyPresetData(styles, generated.data))
                  rememberSuggestedEffect(generated.effect?.id ?? null)
                  onNotice(tt('themeStyle.applied'))
                }}
              >
                {tt('themeStyle.use')}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section aria-label={tt('ps.lit.saved_presets')}>
        <h3 className="ts-section">{tt('ps.lit.saved_presets')}</h3>
        <div className="ts-inline">
          <div style={{ minWidth: 220 }}>
            <TextField label={tt('ps.lit.preset_name')} value={name} maxLength={LIMITS.name} onChange={setName} />
          </div>
          <button
            type="button"
            className="ts-btn"
            style={{ alignSelf: 'flex-end' }}
            disabled={atLimit || !name.trim()}
            onClick={() => { onChange(addPreset(styles, name)); setName('') }}
          >
            {tt('ps.lit.save_current_design_as_preset')}
          </button>
        </div>
        <p className="ts-help">{name.trim() ? `Id: ${nextId}. ` : ''}{saved.length} of {LIMITS.presets} saved.{atLimit ? ' Delete one to save another.' : ''} Presets are stored when you choose Save changes.</p>
        {saved.length === 0 ? (
          <p className="ts-help">{tt('ps.lit.no_saved_presets_yet')}</p>
        ) : (
          <div className="ts-cards">
            {saved.map((preset) => (
              <div key={preset.id} className="ts-item">
                {renamingId === preset.id ? (
                  <div className="ts-inline">
                    <div style={{ minWidth: 160 }}><TextField label={tt('ps.lit.new_name')} value={draft} maxLength={LIMITS.name} onChange={setDraft} /></div>
                    <button type="button" className="ts-btn" style={{ alignSelf: 'flex-end' }} disabled={!draft.trim()} onClick={() => { onChange(renamePreset(styles, preset.id, draft)); setRenamingId(null) }}>Save name</button>
                    <button type="button" className="ts-btn" style={{ alignSelf: 'flex-end' }} onClick={() => setRenamingId(null)}>{tt('ps.lit.cancel')}</button>
                  </div>
                ) : (
                  <h4 className="ts-item__title">{preset.name}</h4>
                )}
                <ThemeThumb data={preset.data} label={preset.name} />
                {liveJson && JSON.stringify(preset.data) === liveJson ? <span className="ts-badge ts-badge--pass">Live on the site</span> : null}
                <div className="ts-inline">
                  <button type="button" className="ts-btn" aria-label={tt('aria.apply', { name: preset.name })} onClick={() => apply(preset)}>{tt('ps.lit.apply')}</button>
                  <button type="button" className="ts-btn" onClick={() => { const copy = addPreset({ ...styles, ...applyPresetData(styles, preset.data) }, `${preset.name} copy`); onChange({ ...styles, presets: copy.presets }) }} disabled={atLimit}>Duplicate</button>
                  <label className="ts-radio"><input type="checkbox" checked={pair.includes(preset.id)} onChange={(e) => setPair(e.target.checked ? [...pair, preset.id].slice(-2) : pair.filter((x) => x !== preset.id))} /> Compare</label>
                  <button type="button" className="ts-btn" aria-label={tt('aria.rename', { name: preset.name })} onClick={() => { setRenamingId(preset.id); setDraft(preset.name) }}>{tt('ps.lit.rename')}</button>
                  <button
                    type="button"
                    className="ts-btn ts-btn--danger"
                    aria-label={tt('aria.delete', { name: preset.name })}
                    onClick={async () => { if (await appConfirm(`Delete the preset "${preset.name}"?`, { danger: true })) onChange(deletePreset(styles, preset.id)) }}
                  >
                    {tt('ps.lit.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {pair.length === 2 ? (
          <div className="ts-compare" aria-label="Compare themes">
            {pair.map((id) => {
              const p = saved.find((x) => x.id === id)
              return p ? <div key={id}><h4 className="ts-item__title">{p.name}</h4><ThemeThumb data={p.data} label={p.name} /></div> : null
            })}
          </div>
        ) : saved.length > 1 ? <p className="ts-help">Tick Compare on two themes to see them side by side.</p> : null}
      </section>
    </div>
  )
}
