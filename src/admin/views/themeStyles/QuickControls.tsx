'use client'

import { WebsiteKitLink } from '@/features/templateLibraries/admin/WebsiteKitLink'
import { useMemo, useState } from 'react'

import { STARTER_PRESETS } from '@/features/themeStyles/presets'
import type { ThemeStyles } from '@/features/themeStyles/types'

import { applyPresetData, resolveColour, snapshotData, type TabKey } from './editorLogic'
import { SelectField } from './fields'
import {
  accentFor,
  applyMood,
  buildQuickTheme,
  contrastReport,
  CORNERS,
  DEFAULT_QUICK,
  fixContrast,
  FONT_PAIRS,
  MOODS,
  randomPalette,
  resolvePair,
  readCorner,
  readDensity,
  stepCorner,
  stepDensity,
  stepFonts,
  stepPalette,
  variations,
  type ButtonLook,
  type Corner,
  type Density,
  type Mood,
  type QuickOptions,
  type SchemeMode,
  type ShadowMood,
  type TextSize,
} from './quickTheme'
import { ThemeThumb } from './ThemeThumb'
import type { InstalledFontOption } from './TypographyControls'

type Props = {
  styles: ThemeStyles
  fonts: InstalledFontOption[]
  onChange: (next: ThemeStyles) => void
  onNotice: (text: string) => void
  onOpenTab: (tab: TabKey) => void
}

const FONT_OWN = [
  { value: 'heading', label: 'Theme heading font' },
  { value: 'body', label: 'Theme body font' },
]

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<{ value: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <div className="ts-field">
      <span className="ts-label">{label}</span>
      <div className="ts-seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" className="ts-btn" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  )
}

/**
 * Quick start tab: a short generator (options in, a few themes out) and a simple mode that changes the current
 * theme with six controls. Both write ordinary theme values, so the full tabs can refine the result.
 */
export function QuickControls({ styles, fonts, onChange, onNotice, onOpenTab }: Props) {
  const [o, setO] = useState<QuickOptions>(() => ({
    ...DEFAULT_QUICK,
    brand: resolveColour('@primary', styles.colours) || DEFAULT_QUICK.brand,
    accent: resolveColour('@accent', styles.colours) || DEFAULT_QUICK.accent,
  }))
  const [lockBrand, setLockBrand] = useState(false)
  const [lockAccent, setLockAccent] = useState(false)
  const [round, setRound] = useState(0)
  const [start, setStart] = useState('blank')
  const [shown, setShown] = useState(false)
  const set = (patch: Partial<QuickOptions>) => setO((cur) => ({ ...cur, ...patch }))

  const startData = useMemo(() => {
    if (start === 'current') return snapshotData(styles)
    return STARTER_PRESETS.find((p) => p.id === start)?.data
  }, [start, styles])

  const list = useMemo(
    () => (shown ? variations(o, `quick${round}`, 4, { brand: lockBrand, accent: lockAccent }, startData) : []),
    [shown, o, round, lockBrand, lockAccent, startData],
  )

  const fontOptions = [...FONT_OWN, ...fonts.map((f) => ({ value: f.id, label: f.label }))]
  const pairs = FONT_PAIRS.map((p) => ({ ...p, ok: resolvePair(p.id, fonts) !== null }))
  const report = useMemo(() => contrastReport(styles), [styles])
  const failing = report.filter((r) => !r.pass)

  const use = (opts: QuickOptions) => {
    onChange(applyPresetData(styles, buildQuickTheme(opts, startData)))
    onNotice('Theme generated into the editor. Refine it in the other tabs, then choose Save changes. Undo restores the previous theme.')
    onOpenTab('colours')
  }

  // Simple mode: each control rewrites only its own part of the current theme.
  const simple = (apply: (data: ReturnType<typeof snapshotData>) => void) => {
    const data = snapshotData(styles)
    apply(data)
    onChange(applyPresetData(styles, data))
  }
  const current = useMemo(() => snapshotData(styles), [styles])
  const cornerNow = readCorner(current)
  const densityNow = readDensity(current)
  const brandNow = resolveColour('@primary', styles.colours) || o.brand
  const accentNow = resolveColour('@accent', styles.colours) || o.accent

  return (
    <div className="ts-list">
      <section className="ts-item" aria-label="Simple mode">
        <h3 className="ts-item__title">Simple mode</h3>
        <p className="ts-help">Six controls change the theme you have now. The full tabs hold every detail.</p>
        <div className="ts-grid">
          <div className="ts-field">
            <label className="ts-label" htmlFor="qs-brand">Brand colour</label>
            <input id="qs-brand" className="ts-color" type="color" value={/^#[0-9a-f]{6}$/i.test(brandNow) ? brandNow : '#2e3192'} onChange={(e) => simple((d) => stepPalette(d, { brand: e.target.value, accent: accentNow, mode: d.colours.some((c) => c.darkValue) ? 'both' : 'light' }))} />
          </div>
          <div className="ts-field">
            <label className="ts-label" htmlFor="qs-accent">Accent colour</label>
            <input id="qs-accent" className="ts-color" type="color" value={/^#[0-9a-f]{6}$/i.test(accentNow) ? accentNow : '#c2410c'} onChange={(e) => simple((d) => stepPalette(d, { brand: brandNow, accent: e.target.value, mode: d.colours.some((c) => c.darkValue) ? 'both' : 'light' }))} />
          </div>
          <SelectField<string> label="Heading font" value={styles.typography.find((t) => t.id === 'h1')?.fontFamily ?? 'heading'} options={fontOptions} onChange={(v) => simple((d) => stepFonts(d, v, d.typography.find((t) => t.id === 'body')?.fontFamily ?? 'body'))} />
          <SelectField<string> label="Body font" value={styles.typography.find((t) => t.id === 'body')?.fontFamily ?? 'body'} options={fontOptions} onChange={(v) => simple((d) => stepFonts(d, d.typography.find((t) => t.id === 'h1')?.fontFamily ?? 'heading', v))} />
          <SelectField<Corner> label="Roundness" value={cornerNow} options={CORNERS.map((c) => ({ value: c.id, label: c.label }))} onChange={(v) => { set({ corner: v }); simple((d) => stepCorner(d, v)) }} />
          <SelectField<Density> label="Density" value={densityNow} options={[{ value: 'compact', label: 'Compact' }, { value: 'default', label: 'Default' }, { value: 'comfortable', label: 'Comfortable' }]} onChange={(v) => { set({ density: v }); simple((d) => stepDensity(d, v)) }} />
        </div>
      </section>

      <section className="ts-item" aria-label="Contrast check">
        <h3 className="ts-item__title">Contrast check (WCAG AA)</h3>
        {failing.length === 0 ? (
          <p className="ts-notice ts-notice--ok">Every text and colour pair passes AA.</p>
        ) : (
          <>
            <table className="ts-contrast">
              <thead><tr><th>Pair</th><th>Mode</th><th>Ratio</th></tr></thead>
              <tbody>
                {failing.map((r) => (
                  <tr key={`${r.id}${r.dark}`}><td>{r.label}</td><td>{r.dark ? 'Dark' : 'Light'}</td><td><span className="ts-badge ts-badge--fail">{r.ratio.toFixed(1)}:1</span></td></tr>
                ))}
              </tbody>
            </table>
            <div><button type="button" className="ts-btn" onClick={() => simple((d) => { const n = fixContrast(d); onNotice(n.length ? `Adjusted ${n.join(', ')} to reach AA.` : 'Nothing to adjust.') })}>Fix all to AA</button></div>
          </>
        )}
      </section>

      <section className="ts-item" aria-label="Quick theme generator">
        <h3 className="ts-item__title">Quick theme generator</h3>
        <p className="ts-help">Answer a few questions, compare four themes, pick one and open it in the full editor.</p>
        <div className="ts-grid">
          <SelectField<string>
            label="Start from"
            value={start}
            options={[{ value: 'blank', label: 'Blank (defaults)' }, { value: 'current', label: 'My current theme' }, ...STARTER_PRESETS.map((p) => ({ value: p.id, label: `Preset: ${p.name}` }))]}
            onChange={setStart}
          />
        </div>
        <WebsiteKitLink />
        <p className="ts-help">
          Or start from a website or an uploaded style guide:{' '}
          <button type="button" className="ts-btn" onClick={() => onOpenTab('clone')}>Open Clone a site</button>
        </p>
        <div className="ts-seg" role="group" aria-label="Mood shortcuts">
          <span className="ts-label">Mood</span>
          {(Object.keys(MOODS) as Mood[]).map((m) => (
            <button key={m} type="button" className="ts-btn" onClick={() => setO((cur) => applyMood(cur, m))}>{MOODS[m].label}</button>
          ))}
        </div>
        <div className="ts-grid">
          <div className="ts-field">
            <label className="ts-label" htmlFor="qg-brand">Brand colour</label>
            <input id="qg-brand" className="ts-color" type="color" value={o.brand} onChange={(e) => set({ brand: e.target.value, accent: lockAccent ? o.accent : accentFor(e.target.value) })} />
            <label className="ts-radio"><input type="checkbox" checked={lockBrand} onChange={(e) => setLockBrand(e.target.checked)} /> Lock</label>
          </div>
          <div className="ts-field">
            <label className="ts-label" htmlFor="qg-accent">Accent colour</label>
            <input id="qg-accent" className="ts-color" type="color" value={o.accent} onChange={(e) => set({ accent: e.target.value })} />
            <label className="ts-radio"><input type="checkbox" checked={lockAccent} onChange={(e) => setLockAccent(e.target.checked)} /> Lock</label>
          </div>
          <div className="ts-field">
            <span className="ts-label">Colours</span>
            <button type="button" className="ts-btn" onClick={() => { setRound((n) => n + 1); setO((cur) => ({ ...cur, ...randomPalette(`gen${round + 1}`, cur, { brand: lockBrand, accent: lockAccent }) })) }}>Generate a palette</button>
          </div>
        </div>
        <div className="ts-grid">
          <SelectField<Corner> label="Corners" value={o.corner} options={CORNERS.map((c) => ({ value: c.id, label: c.label }))} onChange={(v) => set({ corner: v })} />
          <SelectField<string>
            label="Font pair"
            value={fontOptions.some((f) => f.value === o.headingFont) && pairs.find((p) => resolvePair(p.id, fonts)?.headingFont === o.headingFont && resolvePair(p.id, fonts)?.bodyFont === o.bodyFont) ? pairs.find((p) => resolvePair(p.id, fonts)?.headingFont === o.headingFont && resolvePair(p.id, fonts)?.bodyFont === o.bodyFont)!.id : 'own'}
            options={[{ value: 'own', label: 'Theme fonts (no change)' }, ...pairs.map((p) => ({ value: p.id, label: p.ok ? p.label : `${p.label} (install in Site fonts)` }))]}
            onChange={(v) => {
              const r = resolvePair(v, fonts)
              if (r) set(r)
              else if (v === 'own') set({ headingFont: 'heading', bodyFont: 'body' })
              else onNotice('Install both fonts of that pair in Site fonts to use it. Any installed font can be picked below.')
            }}
          />
          <SelectField<string> label="Heading font" value={o.headingFont} options={fontOptions} onChange={(v) => set({ headingFont: v })} />
          <SelectField<string> label="Body font" value={o.bodyFont} options={fontOptions} onChange={(v) => set({ bodyFont: v })} />
          <SelectField<SchemeMode> label="Colour scheme" value={o.mode} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'both', label: 'Light and dark' }]} onChange={(v) => set({ mode: v })} />
          <SelectField<Density> label="Density" value={o.density} options={[{ value: 'compact', label: 'Compact' }, { value: 'default', label: 'Default' }, { value: 'comfortable', label: 'Comfortable' }]} onChange={(v) => set({ density: v })} />
          <SelectField<ShadowMood> label="Shadows" value={o.shadow} options={[{ value: 'flat', label: 'Flat' }, { value: 'soft', label: 'Soft' }, { value: 'bold', label: 'Bold' }]} onChange={(v) => set({ shadow: v })} />
          <SelectField<ButtonLook> label="Buttons" value={o.buttons} options={[{ value: 'solid', label: 'Solid' }, { value: 'outline', label: 'Outline' }, { value: 'soft', label: 'Soft' }]} onChange={(v) => set({ buttons: v })} />
          <SelectField<TextSize> label="Font size" value={o.textSize} options={[{ value: 'small', label: 'Small' }, { value: 'default', label: 'Default' }, { value: 'large', label: 'Large' }]} onChange={(v) => set({ textSize: v })} />
        </div>
        <div className="ts-inline">
          <button type="button" className="ts-btn ts-btn--primary" onClick={() => { setShown(true); setRound((n) => n + 1) }}>{shown ? 'Show four more' : 'Show four themes'}</button>
        </div>
        {list.length > 0 && (
          <div className="ts-cards">
            {list.map((v, i) => (
              <div key={`${round}-${i}`} className="ts-item">
                <ThemeThumb data={v.data} label={`Variation ${i + 1}`} />
                <p className="ts-help">All text pairs pass AA.</p>
                <div className="ts-inline">
                  <button type="button" className="ts-btn" onClick={() => setO(v.options)}>Keep these colours</button>
                  <button type="button" className="ts-btn ts-btn--primary" onClick={() => use(v.options)}>Open in full editor</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
