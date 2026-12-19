'use client'

import { appConfirm } from '@/admin/components/AppDialog'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useCallback, useEffect, useRef, useState } from 'react'

import { CollapsibleCard } from '@/admin/components/CollapsibleCard'
import type { ThemeStyles } from '@/features/themeStyles/types'

import './google-connection.css'
import './themeStyles/themeStyles.css'
import { ButtonControls } from './themeStyles/ButtonControls'
import { ClassControls } from './themeStyles/ClassControls'
import { ColourControls } from './themeStyles/ColourControls'
import { LayoutControls } from './themeStyles/LayoutControls'
import { PresetControls } from './themeStyles/PresetControls'
import { TableControls } from './themeStyles/TableControls'
import { QuickControls } from './themeStyles/QuickControls'
import { toBootstrapScss, toShineCss, toThemeCss } from './themeStyles/themeExport'
import { CloneThemeControls } from './themeStyles/CloneThemeControls'
import { ThemeTour } from './themeStyles/ThemeTour'
import { DomainThemeControls } from './themeStyles/DomainThemeControls'
import { ThemeStylesPreview } from './themeStyles/ThemeStylesPreview'
import type { PreviewGroup } from './themeStyles/previewKitchen'
import { TypePresetControls } from './themeStyles/TypePresetControls'
import { TypographyControls, type InstalledFontOption } from './themeStyles/TypographyControls'
import { parseImport, resetTab, type TabKey } from './themeStyles/editorLogic'

type Props = { initialStyles: ThemeStyles; saved: boolean; fonts: InstalledFontOption[] }
type Notice = { tone: 'ok' | 'error' | 'warn'; text: string }

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'quick', label: 'Quick start' },
  { key: 'colours', label: 'Colours' },
  { key: 'typography', label: 'Typography' },
  { key: 'buttons', label: 'Buttons' },
  { key: 'tables', label: 'Tables' },
  { key: 'layout', label: 'Layout and forms' },
  { key: 'classes', label: 'Style classes' },
  { key: 'presets', label: 'Presets' },
  { key: 'domains', label: 'Domains' },
  { key: 'clone', label: 'Site or style guide' },
]

/** The Theme styles screen (/admin/theme-styles): editor on the left, live preview on the right. */
export function ThemeStylesClient({ initialStyles, saved, fonts }: Props) {
  const t = useAdminT()
  const [styles, setStylesRaw] = useState<ThemeStyles>(initialStyles)
  // Undo and redo: every change pushes the previous theme (capped), a burst of edits within 600 ms is one step.
  const past = useRef<ThemeStyles[]>([])
  const future = useRef<ThemeStyles[]>([])
  const lastPush = useRef(0)
  const [, bump] = useState(0)
  const [compare, setCompare] = useState(false)
  const [proposal, setProposal] = useState<ThemeStyles | null>(null)
  const setStyles = useCallback((next: ThemeStyles) => {
    setStylesRaw((cur) => {
      const now = Date.now()
      if (now - lastPush.current > 600) {
        past.current = [...past.current.slice(-49), cur]
        future.current = []
      }
      lastPush.current = now
      return next
    })
    bump((n) => n + 1)
  }, [])
  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    setStylesRaw((cur) => {
      future.current = [...future.current, cur]
      return prev
    })
    lastPush.current = 0
    bump((n) => n + 1)
  }
  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    setStylesRaw((cur) => {
      past.current = [...past.current, cur]
      return next
    })
    lastPush.current = 0
    bump((n) => n + 1)
  }
  const [baseline, setBaseline] = useState<string>(() => JSON.stringify(initialStyles))
  const [tab, setTab] = useState<TabKey>(saved ? 'colours' : 'quick')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(saved ? null : { tone: 'warn', text: 'Nothing is saved yet. The site keeps its original look until you save.' })
  const fileRef = useRef<HTMLInputElement>(null)

  const dirty = JSON.stringify(styles) !== baseline
  const [focusSection, setFocusSection] = useState<string | null>(null)

  // Clicking an element in the preview opens its tab, then scrolls to and highlights its controls.
  const pick = useCallback((group: PreviewGroup) => {
    setTab(group.tab)
    setFocusSection(group.section ?? null)
  }, [])
  useEffect(() => {
    if (!focusSection) return
    const timer = window.setTimeout(() => {
      const el = document.getElementById(focusSection)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        el.classList.add('ts-flash')
        window.setTimeout(() => el.classList.remove('ts-flash'), 1600)
      }
      setFocusSection(null)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [focusSection, tab])

  useEffect(() => {
    if (!dirty) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  const save = async () => {
    setBusy(true)
    setNotice(null)
    try {
      const response = await fetch('/api/admin-theme-styles', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ styles }),
      })
      const body = (await response.json().catch((): null => null)) as { ok?: boolean; styles?: ThemeStyles; error?: string } | null
      if (response.ok && body?.ok && body.styles) {
        setStylesRaw(body.styles)
        setBaseline(JSON.stringify(body.styles))
        setNotice({ tone: 'ok', text: 'Theming saved. The public site picks it up shortly.' })
      } else {
        setNotice({ tone: 'error', text: body?.error || 'Theming could not be saved. Try again.' })
      }
    } catch {
      setNotice({ tone: 'error', text: 'Theming could not be saved. Check the connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    const label = TABS.find((t) => t.key === tab)?.label ?? 'this tab'
    if (!(await appConfirm(`Reset ${label} to the default values? Your changes on this tab will be lost until you save.`, { danger: true }))) return
    setStyles(resetTab(styles, tab))
  }

  const download = (name: string, text: string, type: string) => {
    const blob = new Blob([text], { type })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }
  const exportAs = (kind: string) => {
    if (kind === 'json') download('theme-styles.json', JSON.stringify(styles, null, 2), 'application/json')
    else if (kind === 'css') download('theme.css', toThemeCss(styles, fonts), 'text/css')
    else if (kind === 'shine') download('shine-theme.css', toShineCss(styles), 'text/css')
    else if (kind === 'bootstrap') download('bootstrap-variables.scss', toBootstrapScss(styles, fonts), 'text/plain')
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    const result = parseImport(await file.text())
    if (fileRef.current) fileRef.current.value = ''
    if (result.ok === false) {
      setNotice({ tone: 'error', text: result.error })
      return
    }
    setStyles(result.styles)
    setNotice({ tone: 'warn', text: 'File loaded into the editor. Review it, then choose Save changes.' })
  }

  return (
    <div className="ts-screen">
      <div className="ts-toolbar">
        <ThemeTour saved={saved} />
        <button type="button" className="ts-btn ts-btn--primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving...' : 'Save changes'}</button>
        {tab !== 'quick' && tab !== 'classes' && tab !== 'presets' && tab !== 'domains' && tab !== 'clone' && <button type="button" className="ts-btn" disabled={busy} onClick={reset}>Reset this tab to defaults</button>}
        <span className="ts-toolbar__spacer" />
        <button type="button" className="ts-btn" disabled={past.current.length === 0} onClick={undo}>Undo</button>
        <button type="button" className="ts-btn" disabled={future.current.length === 0} onClick={redo}>Redo</button>
        <button type="button" className="ts-btn" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? 'Hide before and after' : 'Before and after'}</button>
        <select className="ts-input ts-pv__select" aria-label="Export" value="" onChange={(e) => { exportAs(e.target.value); e.target.value = '' }}>
          <option value="">Export...</option>
          <option value="json">Engage theme (JSON)</option>
          <option value="css">CSS variables (theme.css)</option>
          <option value="shine">Shine variables (CSS)</option>
          <option value="bootstrap">Bootstrap variables (SCSS)</option>
        </select>
        <button type="button" className="ts-btn" onClick={() => fileRef.current?.click()}>Import</button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="ts-visually-hidden" aria-label={t('aria.theme.importFile')} tabIndex={-1} onChange={(event) => void importFile(event.target.files?.[0])} />
        {dirty && <span className="ts-notice ts-notice--warn">Unsaved changes</span>}
      </div>
      {notice && <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`ts-notice ts-notice--${notice.tone}`}>{notice.text}</p>}

      <div className="ts-layout">
        <div className="ts-main">
          <div className="ts-tabs" role="tablist" aria-label={t('aria.theme.groups')}>
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" id={`ts-tab-${t.key}`} aria-selected={tab === t.key} aria-controls="ts-panel" className="ts-tab" onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </div>
          <div id="ts-panel" role="tabpanel" aria-labelledby={`ts-tab-${tab}`}>
            <CollapsibleCard id={`theme-styles-${tab}`} title={TABS.find((t) => t.key === tab)?.label ?? ''}>
              {tab === 'quick' && <QuickControls styles={styles} fonts={fonts} onChange={setStyles} onNotice={(text) => setNotice({ tone: 'warn', text })} onOpenTab={setTab} />}
              {tab === 'colours' && <ColourControls colours={styles.colours} onChange={(colours) => setStyles({ ...styles, colours })} />}
              {tab === 'typography' && (
                <>
                  <TypePresetControls presets={styles.typePresets} fonts={fonts} onChange={(typePresets) => setStyles({ ...styles, typePresets })} />
                  <TypographyControls typography={styles.typography} colours={styles.colours} fonts={fonts} onChange={(typography) => setStyles({ ...styles, typography })} />
                </>
              )}
              {tab === 'buttons' && <ButtonControls buttons={styles.buttons} colours={styles.colours} onChange={(buttons) => setStyles({ ...styles, buttons })} />}
              {tab === 'tables' && <TableControls styles={styles} colours={styles.colours} onChange={setStyles} />}
              {tab === 'layout' && <LayoutControls styles={styles} onChange={setStyles} />}
              {tab === 'classes' && <ClassControls classes={styles.classes} onChange={(classes) => setStyles({ ...styles, classes })} />}
              {tab === 'domains' && <DomainThemeControls styles={styles} />}
              {tab === 'clone' && <CloneThemeControls styles={styles} onChange={setStyles} onProposal={setProposal} onNotice={(text) => setNotice({ tone: 'warn', text })} />}
              {tab === 'presets' && <PresetControls styles={styles} live={JSON.parse(baseline) as ThemeStyles} onChange={setStyles} onNotice={(text) => setNotice({ tone: 'warn', text })} />}
            </CollapsibleCard>
          </div>
        </div>
        <aside className="ts-aside" aria-label={t('aria.theme.livePreview')}>
          <h2 className="ts-aside__title">Live preview</h2>
          {compare ? (
            <div className="ts-compare">
              <div><h3 className="ts-item__title">Saved</h3><ThemeStylesPreview styles={JSON.parse(baseline) as ThemeStyles} tab={tab} fonts={fonts} /></div>
              <div><h3 className="ts-item__title">Now</h3><ThemeStylesPreview styles={styles} tab={tab} fonts={fonts} onPick={pick} /></div>
            </div>
          ) : (
            <ThemeStylesPreview styles={proposal ?? styles} tab={tab} fonts={fonts} onPick={pick} />
          )}
          {proposal ? <p className="ts-notice ts-notice--warn">Previewing the proposal from Start from. Apply it or discard it on the left.</p> : null}
          <p className="ts-help">The preview shows your edits before they are saved. Click anything in it to open its controls.</p>
        </aside>
      </div>
    </div>
  )
}
