'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { createContext, useCallback, useContext, useMemo } from 'react'

import { useAdminHref, useAdminRoot } from '@/admin/adminRoute/AdminRouteProvider'
import { rebaseAdminPath } from '@/features/security/adminPath'
import { embedLinkQuery, withEmbedQuery } from './embedQuery'

type ScreenNav = {
  /** The screen's own address, also when it is shown inside a settings tab. */
  pathname: string
  /** The screen's own query. */
  searchParams: { get: (name: string) => string | null }
  push: (url: string) => void
  replace: (url: string) => void
  refresh: () => void
}

const EmbedNavContext = createContext<ScreenNav | null>(null)

/**
 * Address and navigation for a screen that can also be shown inside a settings tab. On its own page this is
 * Next's router. Inside a tab, a move within the screen changes only that screen's part of the settings address.
 */
export function useScreenNav(): ScreenNav {
  const embedded = useContext(EmbedNavContext)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  return useMemo(
    () => embedded ?? { pathname, searchParams, push: (url) => router.push(url), replace: (url) => router.replace(url), refresh: () => router.refresh() },
    [embedded, pathname, searchParams, router],
  )
}

/** Wraps an embedded screen so its own search forms, filters and paging links stay inside the settings tab. */
export function EmbedFrame({ screen, sectionKey, tabKey, query, children }: { screen: string; sectionKey: string; tabKey: string; query: string; children: React.ReactNode }) {
  const router = useRouter()
  const adminHref = useAdminHref()
  const root = useAdminRoot()
  const screenPath = adminHref(screen)

  const go = useCallback(
    (url: string, how: 'push' | 'replace'): boolean => {
      const own = embedLinkQuery(rebaseAdminPath(url, root), screenPath)
      if (own === null) return false
      const search = withEmbedQuery(window.location.search, { key: sectionKey, tab: tabKey, query: own })
      router[how](`${window.location.pathname}${search}#${tabKey}/${sectionKey}`, { scroll: false })
      return true
    },
    [router, root, screenPath, sectionKey, tabKey],
  )

  const nav = useMemo<ScreenNav>(
    () => ({
      pathname: screenPath,
      searchParams: new URLSearchParams(query),
      push: (url) => void (go(url, 'push') || router.push(url)),
      replace: (url) => void (go(url, 'replace') || router.replace(url)),
      refresh: () => router.refresh(),
    }),
    [screenPath, query, go, router],
  )

  // Capture, so a Next link inside the screen does not also navigate.
  const onClickCapture = (event: React.MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest?.('a[href]')
    if (!link || link.hasAttribute('download') || (link.getAttribute('target') ?? '_self') !== '_self') return
    if (!go(link.getAttribute('href') ?? '', 'push')) return
    event.preventDefault()
    event.stopPropagation()
  }

  // Only plain search forms (an explicit method="get" that posts back to this screen). A form with its own handler is left alone.
  const onSubmit = (event: React.FormEvent) => {
    const form = event.target as HTMLFormElement
    if (event.defaultPrevented || form.getAttribute('method')?.toLowerCase() !== 'get') return
    const action = form.getAttribute('action')
    if (action && embedLinkQuery(rebaseAdminPath(action, root), screenPath) === null) return
    const params = new URLSearchParams()
    for (const [name, value] of new FormData(form)) if (typeof value === 'string' && value !== '') params.append(name, value)
    event.preventDefault()
    go(`?${params.toString()}`, 'push')
  }

  return (
    <EmbedNavContext.Provider value={nav}>
      <div className="settings-embed__frame" onClickCapture={onClickCapture} onSubmit={onSubmit}>
        {children}
      </div>
    </EmbedNavContext.Provider>
  )
}
