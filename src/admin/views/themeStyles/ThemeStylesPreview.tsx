'use client'

import { useEffect, useMemo, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { buildThemeStylesCss } from '@/features/themeStyles/css'
import type { ThemeStyles } from '@/features/themeStyles/types'

import type { InstalledFontOption } from './TypographyControls'
import type { TabKey } from './editorLogic'
import { PREVIEW_COMPONENTS_CSS } from './previewComponentsCss.generated'
import { elementGroupHtml, exampleSiteHtml, PREVIEW_CLICK_SCRIPT, PREVIEW_GROUPS, PREVIEW_KITCHEN_CSS, type PreviewGroup, type PreviewGroupId } from './previewKitchen'

export type PreviewView = 'example' | 'elements'
export type PreviewDevice = 'desktop' | 'tablet' | 'mobile'

const DEVICE_WIDTH: Record<PreviewDevice, string> = { desktop: '100%', tablet: '768px', mobile: '390px' }

const BASE_CSS = `
:root{--font-display:Georgia,'Times New Roman',serif;--font-body:system-ui,-apple-system,'Segoe UI',sans-serif}
*{box-sizing:border-box}
html{background:var(--eg-c-background)}
body{margin:0;padding:16px;font-family:var(--font-body);background:var(--eg-c-background);color:var(--eg-c-text)}
h1,h2,h3,h4,h5,h6,p{margin:0 0 .6em}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}
.sw{border:1px solid var(--eg-c-border);border-radius:8px;overflow:hidden;font:12px/1.3 system-ui,sans-serif;background:var(--eg-c-surface);color:var(--eg-c-text)}
.sw i{display:block;height:36px}
.sw b{display:block;padding:4px 6px 0;font-weight:600}
.sw span{display:block;padding:0 6px 4px;opacity:.7}
caption{caption-side:bottom;padding-top:6px;text-align:left}
table{border-collapse:collapse;width:100%}
label{display:block;margin-bottom:4px}
input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea{width:100%}
`

/** The editor tab to show in the Elements view when a tab is open. */
export function groupForTab(tab: TabKey): PreviewGroupId {
  switch (tab) {
    case 'colours':
      return 'colours'
    case 'typography':
      return 'typography'
    case 'buttons':
      return 'buttons'
    case 'tables':
      return 'tables'
    default:
      return 'forms'
  }
}

/** One sample per style class, so an edit shows at once. */
function classSamples(styles: ThemeStyles): string {
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  return `<section class="kg"><h6 class="kg__title">Style classes</h6>${styles.classes.map((c) => `<p><span class="eg-cls-${c.id}" style="display:inline-block;padding:8px 14px">${esc(c.name)}</span></p>`).join('') || '<p>No style classes yet.</p>'}</section>`
}

/** Makes :hover and :focus rules also match .is-hover and .is-focus, so the preview can show those states at rest. */
export function forceStates(css: string): string {
  return css.replace(/:hover/g, ':is(:hover,.is-hover)').replace(/:focus(-visible)?(?![-\w])/g, (_m, v: string | undefined) => `:is(:focus${v ?? ''},.is-focus)`)
}

export type PreviewOptions = { view: PreviewView; group: PreviewGroupId; dark?: boolean; tab?: TabKey; fonts?: InstalledFontOption[] }

/** A whole sample site drawn with the theme: header, hero, stat cards, alerts, charts, calendar, tabs, tables, form and footer. */
export function sampleHomepage(styles: ThemeStyles): string {
  return exampleSiteHtml(styles)
}

export function buildPreviewDoc(styles: ThemeStyles, opts: PreviewOptions): string {
  let css = ''
  try {
    css = forceStates(buildThemeStylesCss(styles, { saved: true }))
  } catch {
    css = ''
  }
  const body = opts.view === 'example' ? exampleSiteHtml(styles) : opts.tab === 'classes' ? classSamples(styles) : elementGroupHtml(opts.group, styles)
  const style = `${BASE_CSS}${PREVIEW_COMPONENTS_CSS}${css}${PREVIEW_KITCHEN_CSS}`.replace(/<\/style/gi, '')
  return `<!doctype html><html lang="en"${opts.dark ? ' data-theme="dark"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${style}</style></head><body>${body}<script>${PREVIEW_CLICK_SCRIPT}</script></body></html>`
}

type Props = {
  styles: ThemeStyles
  tab: TabKey
  fonts?: InstalledFontOption[]
  /** Called when a section of the preview is clicked, so the editor can open its controls. */
  onPick?: (group: PreviewGroup) => void
}

/** The live preview: Example page or Elements view, with width and light/dark switches. Clicking an element opens its controls. */
export function ThemeStylesPreview({ styles, tab, fonts = [], onPick }: Props) {
  const t = useAdminT()
  const [view, setView] = useState<PreviewView>('example')
  const [group, setGroup] = useState<PreviewGroupId>(groupForTab(tab))
  const [device, setDevice] = useState<PreviewDevice>('desktop')
  const [dark, setDark] = useState(false)

  useEffect(() => {
    setGroup(groupForTab(tab))
  }, [tab])

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data as { engageThemePreview?: boolean; group?: string } | null
      if (!data || data.engageThemePreview !== true || typeof data.group !== 'string') return
      const hit = PREVIEW_GROUPS.find((g) => g.id === data.group)
      if (hit) onPick?.(hit)
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [onPick])

  const doc = useMemo(() => buildPreviewDoc(styles, { view, group, dark, tab, fonts }), [styles, view, group, dark, tab, fonts])
  return (
    <div className="ts-pv">
      <div className="ts-pv__bar">
        <div className="ts-pv__seg" role="group" aria-label="Preview view">
          <button type="button" className="ts-btn" aria-pressed={view === 'example'} onClick={() => setView('example')}>Example page</button>
          <button type="button" className="ts-btn" aria-pressed={view === 'elements'} onClick={() => setView('elements')}>Elements</button>
        </div>
        {view === 'elements' && (
          <select className="ts-input ts-pv__select" aria-label="Element group" value={group} onChange={(e) => setGroup(e.target.value as PreviewGroupId)}>
            {PREVIEW_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>{g.label}</option>
            ))}
          </select>
        )}
        <div className="ts-pv__seg" role="group" aria-label="Preview width">
          {(['desktop', 'tablet', 'mobile'] as const).map((d) => (
            <button key={d} type="button" className="ts-btn" aria-pressed={device === d} onClick={() => setDevice(d)}>{d[0].toUpperCase() + d.slice(1)}</button>
          ))}
        </div>
        <button type="button" className="ts-btn" aria-pressed={dark} onClick={() => setDark(!dark)}>{dark ? 'Dark' : 'Light'}</button>
      </div>
      <div className="ts-pv__stage">
        <iframe className="ts-preview" style={{ width: DEVICE_WIDTH[device] }} title={t('tsp.iframeTitle')} sandbox="allow-scripts" srcDoc={doc} />
      </div>
    </div>
  )
}
