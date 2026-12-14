'use client'

import { useEffect, useMemo, useState } from 'react'

import { applyClonedTheme, type ClonedTheme, type ClonePick } from '@/features/themeStyles/cloneSite'
import type { ThemeStyles } from '@/features/themeStyles/types'

type Props = {
  styles: ThemeStyles
  onChange: (next: ThemeStyles) => void
  onNotice: (text: string) => void
  /** Shows the proposed theme in the live preview while the owner reviews it; null clears it. */
  onProposal?: (proposal: ThemeStyles | null) => void
}

type Source = 'site' | 'guide'
type Found = { host: string; theme: ClonedTheme }
type Providers = Partial<Record<'claude' | 'openai' | 'gemini', boolean>>

const PROVIDER_NAMES = { claude: 'Claude', openai: 'OpenAI', gemini: 'Google Gemini' } as const

/**
 * Start from a website or an uploaded style guide. Either source gives a proposal: colours, type scale, button shape, link
 * colour, form field look, chart colours and corner radius. The proposal shows in the live preview with a tick box for each
 * group; nothing changes until Apply, and nothing is saved until Save changes. A style guide file is read in memory and never stored.
 */
export function CloneThemeControls({ styles, onChange, onNotice, onProposal }: Props) {
  const [source, setSource] = useState<Source>('site')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [provider, setProvider] = useState('')
  const [providers, setProviders] = useState<Providers>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  const [colours, setColours] = useState<string[]>([])
  const [groups, setGroups] = useState({ radius: true, typeScale: true, button: true, links: true, fields: true, charts: true })

  useEffect(() => {
    let live = true
    fetch('/api/admin-design-assist', { credentials: 'include' })
      .then(async (res) => ((await res.json().catch((): object => ({}))) as { providers?: Providers }).providers ?? {})
      .then((p) => live && setProviders(p))
      .catch((): void => undefined)
    return () => {
      live = false
    }
  }, [])

  const pick: ClonePick = useMemo(() => ({ colours, ...groups }), [colours, groups])
  const proposal = useMemo(() => (found ? applyClonedTheme(styles, found.theme, pick) : null), [found, styles, pick])
  useEffect(() => {
    onProposal?.(proposal)
    return () => onProposal?.(null)
  }, [proposal, onProposal])

  const accept = (host: string, theme: ClonedTheme) => {
    setFound({ host, theme })
    setColours(theme.colours.map((c) => c.id))
    setGroups({ radius: theme.radius !== null, typeScale: Boolean(theme.typeScale), button: Boolean(theme.button), links: Boolean(theme.linkColour), fields: Boolean(theme.field), charts: Boolean(theme.charts) })
  }

  const read = async () => {
    setBusy(true)
    setError('')
    setFound(null)
    try {
      let res: Response
      if (source === 'site') {
        res = await fetch('/api/admin-theme-clone', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
      } else {
        const form = new FormData()
        if (file) form.append('file', file)
        if (provider) form.append('provider', provider)
        res = await fetch('/api/admin-theme-styleguide', { method: 'POST', credentials: 'include', body: form })
      }
      const body = (await res.json().catch((): { ok?: boolean; error?: string } => ({}))) as { ok?: boolean; error?: string; host?: string; theme?: ClonedTheme }
      if (!res.ok || body.ok === false || !body.theme) setError(body.error || (source === 'site' ? 'The site could not be read.' : 'The file could not be read.'))
      else accept(body.host ?? '', body.theme)
    } catch {
      setError(source === 'site' ? 'The site could not be read.' : 'The file could not be read.')
    }
    setBusy(false)
  }

  const apply = () => {
    if (!found || !proposal) return
    onChange(proposal)
    onProposal?.(null)
    onNotice(`Look from ${found.host} applied to the editor. Review the preview, then choose Save changes.`)
    setFound(null)
  }

  const t = found?.theme
  const group = (key: keyof typeof groups, label: string, present: boolean) =>
    present ? (
      <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" checked={groups[key]} onChange={(e) => setGroups({ ...groups, [key]: e.target.checked })} /> {label}
      </label>
    ) : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="ts-seg" role="group" aria-label="Start from">
        <button type="button" className="ts-btn" aria-pressed={source === 'site'} onClick={() => setSource('site')}>A website</button>
        <button type="button" className="ts-btn" aria-pressed={source === 'guide'} onClick={() => setSource('guide')}>A style guide file</button>
      </div>
      {source === 'site' ? (
        <>
          <p className="ts-help">Paste the address of a site whose look you like. We read its public page and stylesheets and propose colours, type sizes, button shape, link colour, form fields and corners. Nothing changes until you apply and save.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input type="url" aria-label="Website address" placeholder="https://example.com" value={url} onChange={(event) => setUrl(event.target.value)} style={{ minWidth: 260 }} />
            <button type="button" className="ts-btn ts-btn--primary" disabled={busy || !url.trim()} onClick={() => void read()}>{busy ? 'Reading...' : 'Read site'}</button>
          </div>
        </>
      ) : (
        <>
          <p className="ts-help">Upload a brand style guide: PDF, PNG, JPG, or a text, Markdown, CSS or JSON file (up to 4 MB). Colours and fonts are read from it. The file is read in memory and never stored. Images need an AI key; with a key the model can also read PDFs and text more accurately.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input type="file" aria-label="Style guide file" accept=".pdf,.png,.jpg,.jpeg,.txt,.md,.css,.json,application/pdf,image/png,image/jpeg,text/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <select className="ts-input ts-pv__select" aria-label="Read with AI" value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="">No AI (read the text)</option>
              {(Object.keys(PROVIDER_NAMES) as Array<keyof typeof PROVIDER_NAMES>).filter((p) => providers[p]).map((p) => <option key={p} value={p}>Read with {PROVIDER_NAMES[p]}</option>)}
            </select>
            <button type="button" className="ts-btn ts-btn--primary" disabled={busy || !file} onClick={() => void read()}>{busy ? 'Reading...' : 'Read file'}</button>
          </div>
        </>
      )}
      {error ? <p role="alert">{error}</p> : null}
      {found && t ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p role="status">{t.note} The preview on the right shows the proposal; untick anything you do not want.</p>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
            {t.colours.map((c) => (
              <li key={c.id}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={colours.includes(c.id)} onChange={(event) => setColours(event.target.checked ? [...colours, c.id] : colours.filter((id) => id !== c.id))} />
                  <span aria-hidden="true" style={{ width: 24, height: 24, background: c.value, border: '1px solid #8886', display: 'inline-block' }} />
                  <span>{c.label}: {c.value}{c.uses > 1 ? ` (used ${c.uses} times)` : ''}</span>
                </label>
              </li>
            ))}
          </ul>
          {group('radius', `Corner radius ${t.radius}px on buttons and fields`, t.radius !== null)}
          {group('typeScale', `Type sizes: ${Object.entries(t.typeScale ?? {}).map(([k, v]) => `${k} ${v}px`).join(', ')}`, Boolean(t.typeScale))}
          {group('button', `Button padding ${t.button?.paddingY}px by ${t.button?.paddingX}px`, Boolean(t.button))}
          {group('links', `Link colour ${t.linkColour}`, Boolean(t.linkColour))}
          {group('fields', `Form fields: ${t.field?.borderWidth}px border${t.field?.radius != null ? `, ${t.field.radius}px corners` : ''}`, Boolean(t.field))}
          {group('charts', `Chart colours: ${(t.charts ?? []).join(', ')}`, Boolean(t.charts))}
          {t.headingFont || t.bodyFont ? (
            <p className="ts-help">Fonts seen: {[t.headingFont && `headings ${t.headingFont}`, t.bodyFont && `body ${t.bodyFont}`].filter(Boolean).join(', ')}. Add them in Site fonts, then pick them on the Typography tab (fonts are never copied from another site).</p>
          ) : null}
          <div className="ts-inline">
            <button type="button" className="ts-btn ts-btn--primary" onClick={apply}>Apply to the editor</button>
            <button type="button" className="ts-btn" onClick={() => setFound(null)}>Discard</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
