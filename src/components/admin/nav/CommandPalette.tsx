'use client'

import { SETTINGS_PAGES, embeddedScreens } from '@/admin/settingsPages'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { useTheme } from '@/admin/context/ThemeContext'
import { SETTINGS_DESCRIPTIONS } from '@/components/admin/nav/settingsDescriptions'
import type { ResolvedNavGroup } from '@/components/admin/nav/AdminNavClient'
import {
  insideVisualEditor,
  isPaletteShortcut,
  moveIndex,
  pushRecent,
  rankItems,
  type PaletteItem,
} from '@/features/commandPalette/rank'

type Recent = { href: string; label: string }
type Props = {
  groups: ResolvedNavGroup[]
  /** Create links the person may use, by kind. */
  create: { page?: string; post?: string; product?: string }
  sites: { host: string; label: string }[]
  /** Admins also get every screen that opens inside a settings tab. */
  isAdmin?: boolean
}

const RECENT_KEY = 'admin-palette-recent'
const GROUP_TITLES: Record<string, string> = { actions: 'Actions', recent: 'Recent', screens: 'Screens and settings', documents: 'Documents' }

function readRecent(): Recent[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as Recent[]
    return Array.isArray(parsed) ? parsed.filter((r) => r && typeof r.href === 'string' && typeof r.label === 'string') : []
  } catch {
    return []
  }
}

/**
 * Cmd+K / Ctrl+K command palette: jump to any screen or setting, find documents by title, and run common actions.
 * Opens from the sidebar Search button too, so it works on touch. Not opened by the shortcut inside the visual
 * editor, where Ctrl+K is the link button.
 */
export const CommandPalette: React.FC<Props> = ({ groups, create, sites, isAdmin = false }) => {
  const router = useRouter()
  const pathname = usePathname()
  const adminHref = useAdminHref()
  const { setTheme, theme } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState<Recent[]>([])
  const [docs, setDocs] = useState<PaletteItem[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setDocs([])
    lastFocus.current?.focus?.()
  }, [])
  const show = useCallback(() => {
    lastFocus.current = document.activeElement as HTMLElement | null
    setRecent(readRecent())
    setActive(0)
    setOpen(true)
  }, [])

  // Shortcut.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isPaletteShortcut(event) || insideVisualEditor(window.location.pathname)) return
      event.preventDefault()
      if (open) close()
      else show()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close, show])
  // The sidebar Search button.
  useEffect(() => {
    const onOpen = () => show()
    window.addEventListener('admin-palette:open', onOpen)
    return () => window.removeEventListener('admin-palette:open', onOpen)
  }, [show])
  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  // Remember screens as they are visited.
  useEffect(() => {
    const hit = groups.flatMap((g) => g.entities).find((e) => pathname === e.href || pathname.startsWith(`${e.href}/`))
    if (!hit) return
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(pushRecent(readRecent(), { href: hit.href, label: hit.label })))
    } catch {
      /* private mode: recents are optional */
    }
  }, [pathname, groups])

  // Document search, debounced, only after two characters.
  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setDocs([])
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin-command-search?q=${encodeURIComponent(query.trim())}`, { credentials: 'include', signal: controller.signal })
        if (!response.ok) return
        const body = (await response.json()) as { hits?: { id: string; label: string; hint: string; href: string }[] }
        setDocs((body.hits ?? []).map((hit) => ({ ...hit, group: 'documents' as const })))
      } catch {
        /* aborted or offline: keep the local results */
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, open])

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = []
    if (create.page) out.push({ id: 'a:new-page', group: 'actions', label: 'New page', href: create.page, keywords: 'create add' })
    if (create.post) out.push({ id: 'a:new-post', group: 'actions', label: 'New post', href: create.post, keywords: 'create add blog' })
    if (create.product) out.push({ id: 'a:new-product', group: 'actions', label: 'New product', href: create.product, keywords: 'create add shop' })
    for (const site of sites) out.push({ id: `a:site:${site.host}`, group: 'actions', label: `Switch site: ${site.label}`, hint: site.host, keywords: 'domain' })
    out.push({ id: 'a:theme', group: 'actions', label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', keywords: 'toggle theme dark light mode' })
    out.push({ id: 'a:prefs', group: 'actions', label: 'Open my preferences', href: adminHref('/settings/my-preferences'), keywords: 'language profile' })
    out.push({ id: 'a:logout', group: 'actions', label: 'Log out', keywords: 'sign out' })
    for (const r of recent) out.push({ id: `r:${r.href}`, group: 'recent', label: r.label, href: r.href })
    for (const group of groups)
      for (const entity of group.entities)
        out.push({ id: `s:${entity.href}`, group: 'screens', label: entity.label, hint: SETTINGS_DESCRIPTIONS[entity.slug] ?? group.label, keywords: `${group.label} ${entity.slug}`, href: entity.href })
    // Settings tabs (Theme, Roles, Interface languages and the rest now live on tabs, not in the sidebar).
    for (const page of SETTINGS_PAGES)
      for (const tab of page.tabs)
        out.push({ id: `t:${page.key}:${tab.key}`, group: 'screens', label: `${page.title}: ${tab.label}`, hint: tab.description, keywords: `settings ${tab.key}`, href: adminHref(`${page.path}#${tab.key}`) })
    // The screens inside those tabs (Theming, Roles, Interface languages and the rest), unless the sidebar already lists them by that name.
    if (isAdmin) {
      const listed = new Set(groups.flatMap((group) => group.entities.map((entity) => entity.label.toLowerCase())))
      const seen = new Set<string>()
      for (const screen of embeddedScreens()) {
        const name = screen.label.toLowerCase()
        if (listed.has(name) || seen.has(name)) continue
        seen.add(name)
        out.push({ id: `e:${screen.key}`, group: 'screens', label: screen.label, hint: `Settings, ${screen.where}`, keywords: `settings ${screen.description}`, href: adminHref(screen.path) })
      }
    }
    return [...out, ...docs]
  }, [create, sites, theme, adminHref, recent, groups, docs, isAdmin])

  // With no query show actions and recent only; typing searches everything.
  const results = useMemo(() => {
    const ranked = rankItems(items, query)
    return query.trim() ? ranked : ranked.filter((i) => i.group === 'actions' || i.group === 'recent')
  }, [items, query])

  const run = async (item: PaletteItem) => {
    close()
    if (item.id === 'a:theme') return setTheme(theme === 'dark' ? 'light' : 'dark')
    if (item.id === 'a:logout') {
      try {
        await fetch('/api/users/logout', { credentials: 'include', method: 'POST' })
      } finally {
        router.push(adminHref('/login'))
        router.refresh()
      }
      return
    }
    if (item.id.startsWith('a:site:')) {
      const response = await fetch('/api/admin-site-choice', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ site: item.id.slice('a:site:'.length) }),
      }).catch((): null => null)
      if (response?.ok) router.refresh()
      return
    }
    if (item.href) router.push(item.href)
  }

  const onDialogKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => moveIndex(i, event.key === 'ArrowDown' ? 1 : -1, results.length))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = results[active]
      if (item) void run(item)
    } else if (event.key === 'Tab') {
      // Focus trap: the input is the only tab stop.
      event.preventDefault()
      inputRef.current?.focus()
    }
  }

  if (!open) return null
  return (
    <div
      onMouseDown={(event) => event.target === event.currentTarget && close()}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.45)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '12vh' }}
    >
      <div
        aria-label="Command palette"
        aria-modal="true"
        onKeyDown={onDialogKey}
        ref={dialogRef}
        role="dialog"
        style={{ width: 'min(560px, calc(100vw - 32px))', maxHeight: '70vh', display: 'flex', flexDirection: 'column', background: 'var(--theme-elevation-0, #fff)', color: 'var(--theme-text, #111)', border: '1px solid var(--theme-elevation-150, #ddd)', borderRadius: 10, boxShadow: '0 20px 50px rgba(0,0,0,.3)', overflow: 'hidden' }}
      >
        <input
          aria-activedescendant={results[active] ? `palette-opt-${active}` : undefined}
          aria-controls="palette-list"
          aria-label="Search screens, settings, documents and actions"
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          placeholder="Search screens, settings, documents and actions"
          ref={inputRef}
          role="combobox"
          aria-expanded="true"
          style={{ padding: '14px 16px', fontSize: 16, border: 0, borderBottom: '1px solid var(--theme-elevation-150, #ddd)', outline: 'none', background: 'transparent', color: 'inherit' }}
          value={query}
        />
        <div id="palette-list" role="listbox" style={{ overflowY: 'auto', padding: 6 }}>
          {results.length === 0 ? <div style={{ padding: 16, opacity: 0.7 }}>No results</div> : null}
          {results.map((item, index) => {
            const heading = index === 0 || results[index - 1].group !== item.group ? GROUP_TITLES[item.group] : null
            return (
              <React.Fragment key={item.id}>
                {heading ? <div style={{ padding: '8px 10px 4px', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', opacity: 0.6 }}>{heading}</div> : null}
                <div
                  aria-selected={index === active}
                  id={`palette-opt-${index}`}
                  onClick={() => void run(item)}
                  onMouseMove={() => setActive(index)}
                  role="option"
                  style={{ padding: '8px 10px', borderRadius: 6, cursor: 'pointer', background: index === active ? 'var(--theme-elevation-100, #eee)' : 'transparent' }}
                >
                  <div>{item.label}</div>
                  {item.hint ? <div style={{ fontSize: 12, opacity: 0.65 }}>{item.hint}</div> : null}
                </div>
              </React.Fragment>
            )
          })}
        </div>
        <div style={{ padding: '8px 12px', fontSize: 12, opacity: 0.65, borderTop: '1px solid var(--theme-elevation-150, #ddd)' }}>Up and down to move, Enter to open, Esc to close</div>
      </div>
    </div>
  )
}

/** Sidebar header button that opens the palette (touch friendly). */
export const CommandPaletteButton: React.FC = () => (
  <button
    aria-label="Search (Ctrl+K)"
    className="ac-nav-dashboard ac-nav-search"
    onClick={() => window.dispatchEvent(new Event('admin-palette:open'))}
    title="Search (Ctrl+K)"
    type="button"
  >
    <svg aria-hidden="true" height="15" viewBox="0 0 16 16" width="15">
      <circle cx="7" cy="7" fill="none" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.5 10.5 14 14" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4" />
    </svg>
    <span>Search</span>
  </button>
)

export default CommandPalette
