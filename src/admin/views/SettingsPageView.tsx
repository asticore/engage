import { splitGlobalParts } from '@/admin/settings/splitGlobal'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import type React from 'react'
import { notFound, redirect } from 'next/navigation'
import type { Field } from '@/engine'
import { getAdminContext, hasAdminPanelAccess, getGlobalConfig, isAdminUser, type AdminContext } from '@/admin/auth'
import { readFeatureFlags } from '@/components/admin/shared/resolveEntities'
import { isGlobalEnabled } from '@/features/registry'
import { sanitizeFieldsForClient } from '@/admin/fields/shared'
import { SETTINGS_PAGES, LEGACY_SETTINGS_PATHS, embedSectionKey, pageSections, type SettingsPage, type GlobalSection, type LinkSection } from '@/admin/settingsPages'
import { SettingsEmbedBoundary, SettingsEmbedPending } from './SettingsEmbedBoundary'
import { SettingsPageClient, type SettingsPageSection, type SettingsPageTab } from './SettingsPageClient'
import { trackingDomainContext } from '@/features/tracking/editor/domainContext'
import { latestSettingsChanges, type SettingsChange } from '@/features/security/auditStore'
import { settingsFieldsWithHelp } from '@/admin/settings/settingsFields'
import { globalStatus, groupStatus, linkStatus, LINK_STATUS_GLOBALS, type SectionStatus } from '@/admin/settings/sectionStatus'
import { readEmbedQuery } from '@/admin/settings/embedQuery'
import { EmbedFrame } from '@/admin/settings/EmbedFrame'
import { narrowFields } from '@/admin/settings/narrowFields'
import { hideReplacedLook } from '@/admin/settings/replacedLook'
import { loadThemeStyles } from '@/features/themeStyles/store'

/**
 * Settings page view factory. Creates server components for each page in
 * SETTINGS_PAGES, loaded with globals and rendered with feature-flag visibility.
 *
 * Renders:
 * - Page title and description
 * - Page tabs, each with collapsible sections (a global's EditForm) and link cards
 * - "No access" message if all sections are hidden by permissions
 */

export async function SettingsPageView({ pageKey, searchParams }: { pageKey: string; searchParams?: Record<string, string | string[] | undefined> }) {
  // Embedded screens load one tab at a time: the client asks for a tab with `?tabs=a,b` when it is opened.
  const rawTabs = searchParams?.tabs
  const loadedTabs = new Set((Array.isArray(rawTabs) ? rawTabs.join(',') : rawTabs ?? '').split(',').filter(Boolean))
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  const page = SETTINGS_PAGES.find((p) => p.key === pageKey)
  if (!page) notFound()
  // The first tab is what opens with no hash, so it loads at once.
  const firstTab = page.tabs[0]?.key
  if (firstTab) loadedTabs.add(firstTab)

  const flags = await readFeatureFlags(context.engine)
  const canRead = (slug: string) =>
    Boolean(context.permissions.globals?.[slug]?.read) && isGlobalEnabled(slug, flags)
  const collectionExists = (slug: string) =>
    Boolean(context.permissions.collections?.[slug]?.read)

  // Once a theme is saved, the three old colours are not used any more, so their fields are left out.
  const themeSaved = page.key === 'design' ? (await loadThemeStyles()).saved : false

  // Load all globals of every tab in parallel
  const loadedGlobals = await Promise.all(
    pageSections(page)
      .filter((s): s is GlobalSection => s.kind === 'global')
      .map(async (section) => {
        if (!canRead(section.slug)) return null

        const globalConfig = getGlobalConfig(context.engine, section.slug)
        if (!globalConfig) return null

        const doc = await context.engine.findGlobal({
          slug: section.slug,
          user: context.user,
        })

        return {
          slug: section.slug,
          label: typeof globalConfig.label === 'string' ? globalConfig.label : section.slug,
          fields: hideReplacedLook(section.slug, settingsFieldsWithHelp(section.slug, sanitizeFieldsForClient(globalConfig.fields)), themeSaved),
          doc,
        }
      })
  )

  const globalsBySlug = new Map(
    loadedGlobals.filter((g) => g !== null).map((g) => [g.slug, g])
  )

  // Build the visible tabs. A tab with nothing the user can open is left out.
  const visibleTabs: SettingsPageTab[] = []
  let hasAccessToAnyGlobal = false

  for (const tab of page.tabs) {
    const sections: SettingsPageSection[] = []
    // An embedded screen (admins only) already covers some globals of its tab, so those are not shown twice.
    let lazy = false
    const replaced = new Set<string>()
    if (context.isAdmin) for (const section of tab.sections) if (section.kind === 'link' && section.embed) for (const slug of section.replaces ?? []) replaced.add(slug)
    for (const section of tab.sections) {
      if (section.kind === 'global') {
        if (replaced.has(section.slug)) continue
        const global = globalsBySlug.get(section.slug)
        if (global) {
          // A global with several parts becomes one dropdown per part (never a dropdown inside a dropdown), under one heading.
          const fields = narrowFields(global.fields as never, section) as typeof global.fields
          const parts = splitGlobalParts(fields as never, section, global.doc)
          if (parts) {
            const heading = section.heading ?? section.title ?? global.label
            for (const part of parts) {
              sections.push({ kind: 'global', slug: global.slug, anchor: part.key, label: part.title, fields, doc: global.doc, onlyGroups: part.onlyGroups, excludeGroups: part.excludeGroups, description: part.description, split: true, heading, statusChip: part.first, status: groupStatus(global.slug, part.onlyGroups, global.fields, global.doc as Record<string, unknown>) ?? undefined })
            }
          } else {
            sections.push({ kind: 'global', slug: global.slug, anchor: section.key ?? global.slug, label: section.title ?? global.label, fields, doc: global.doc, onlyGroups: section.onlyGroups, excludeGroups: section.excludeGroups, onlyFields: section.onlyFields, switchList: section.switchList, description: section.description, split: Boolean(section.title), heading: section.heading, status: groupStatus(global.slug, section.onlyGroups, global.fields, global.doc as Record<string, unknown>) ?? undefined })
          }
          hasAccessToAnyGlobal = true
        }
      } else {
        const link = section as LinkSection
        if (link.adminOnly && !context.isAdmin) continue
        if (link.type === 'collection') {
          const slug = link.href.split('/').pop() ?? ''
          if (!collectionExists(slug)) continue
        }
        if (link.embed && context.isAdmin) {
          const key = embedSectionKey(link.label)
          const ownQuery = readEmbedQuery(searchParams, key)
          const load = loadedTabs.has(tab.key) && (!link.onOpen || loadedTabs.has(key) || Object.keys(ownQuery).length > 0)
          if (!load) {
            if (await embedExists(link)) {
              if (!link.onOpen) lazy = true
              sections.push({ ...link, pendingKey: link.onOpen ? key : undefined, node: <SettingsEmbedPending /> })
              continue
            }
          } else {
            const node = await embedNode(link, ownQuery, context)
            if (node) {
              const query = typeof searchParams?.[key] === 'string' ? searchParams[key] : ''
              sections.push({
                ...link,
                node: (
                  // A list screen updates in place, as on its own page. Other screens start fresh for each new search, so their filter boxes match the address.
                  <SettingsEmbedBoundary key={link.type === 'collection' || link.href === '/translations' ? undefined : query} href={link.href}>
                    <EmbedFrame screen={link.href} sectionKey={key} tabKey={tab.key} query={query}>{node}</EmbedFrame>
                  </SettingsEmbedBoundary>
                ),
              })
              continue
            }
          }
        }
        sections.push(link)
      }
    }
    if (sections.length > 0) visibleTabs.push({ key: tab.key, label: tab.label, description: tab.description, topCard: tab.topCard, lazy, sections })
  }

  // If the page has globals but none are visible and no link is either, show a "no access" message
  const hasGlobals = pageSections(page).some((s) => s.kind === 'global')
  if (visibleTabs.length === 0 || (hasGlobals && !hasAccessToAnyGlobal && visibleTabs.every((t) => t.sections.every((s) => s.kind === 'global')))) {
    return <p>You do not have access to these settings.</p>
  }

  // Status chips: worked out from the saved values here, so no secret reaches the browser.
  const statusDocs: Record<string, Record<string, unknown> | null> = {}
  for (const g of globalsBySlug.values()) statusDocs[g.slug] = g.doc as Record<string, unknown>
  const wanted = new Set(pageSections(page).filter((s): s is LinkSection => s.kind === 'link').map((s) => LINK_STATUS_GLOBALS[s.label]).filter((slug): slug is string => Boolean(slug) && !(slug in statusDocs)))
  for (const slug of wanted) {
    statusDocs[slug] = canRead(slug) && getGlobalConfig(context.engine, slug) ? ((await context.engine.findGlobal({ slug, user: context.user })) as Record<string, unknown>) : null
  }
  const statuses: Record<string, SectionStatus> = {}
  for (const g of globalsBySlug.values()) {
    const chip = globalStatus(g.slug, g.doc as Record<string, unknown>)
    if (chip) statuses[`global:${g.slug}`] = chip
  }
  for (const section of pageSections(page)) {
    if (section.kind !== 'link') continue
    const chip = linkStatus(section.label, statusDocs)
    if (chip) statuses[`link:${section.label}`] = chip
  }

  const trackingContext = page.tabs.some((t) => t.topCard === 'tracking-tags') ? await trackingDomainContext() : undefined

  // The audit log is admin-only (its rows name who signed in and changed what), so the line shows to admins only.
  const lastChange = isAdminUser(context.user) ? await lastChangeFor(page) : null

  return <SettingsPageClient page={{ key: page.key, path: page.path, title: page.title, description: page.description }} tabs={visibleTabs} statuses={statuses} trackingContext={trackingContext} lastChange={lastChange} />
}

/** True when the screen can be shown in a tab: a collection list (its read permission is already checked) or a registered admin screen. */
async function embedExists(link: LinkSection): Promise<boolean> {
  if (link.type === 'collection') return true
  const { CUSTOM_ADMIN_VIEWS } = await import('@/admin/adminViewRegistry')
  return CUSTOM_ADMIN_VIEWS.some((v) => v.path === link.href)
}

/** The admin screen behind a link card, as an element to show inside a tab, with its own part of the address as its query. Null when no screen has that path. */
async function embedNode(link: LinkSection, searchParams: Record<string, string | string[]>, context: AdminContext): Promise<React.ReactNode | null> {
  // Imported here, not at the top: the registry imports this file.
  if (link.type === 'collection') {
    const { ListView } = await import('./ListView')
    return <ListView collectionSlug={link.href.split('/').pop() ?? ''} searchParams={searchParams} />
  }
  const { CUSTOM_ADMIN_VIEWS } = await import('@/admin/adminViewRegistry')
  const view = CUSTOM_ADMIN_VIEWS.find((v) => v.path === link.href)
  if (!view) return null
  const Screen = view.Component as React.ComponentType<Record<string, unknown>>
  // The same props the screen gets on its own page (see buildViewProps in RootPage), plus `embedded`.
  return <Screen i18n={context.i18n} engine={context.engine} permissions={context.permissions} user={context.user} visibleEntities={context.visibleEntities} searchParams={searchParams} embedded />
}

/** The newest save across this page's globals, formatted for the page header. Never throws: a log that cannot be read just means no line. */
async function lastChangeFor(page: SettingsPage): Promise<{ by: string | null; at: string } | null> {
  const slugs = pageSections(page).filter((s): s is GlobalSection => s.kind === 'global').map((s) => s.slug)
  const changes: Map<string, SettingsChange> = await latestSettingsChanges(slugs).catch((): Map<string, SettingsChange> => new Map())
  let newest: SettingsChange | null = null
  for (const change of changes.values()) if (!newest || change.at > newest.at) newest = change
  if (!newest) return null
  // The audit log stores ISO times in UTC; shown the same way as the audit screen.
  return { by: newest.by, at: `${newest.at.replace('T', ' ').slice(0, 16)} UTC` }
}

export default SettingsPageView

export const SETTINGS_PAGE_VIEWS = SETTINGS_PAGES.map((page) => ({
  key: `settings-${page.key}`,
  Component: (props: { searchParams?: Record<string, string | string[] | undefined> }) => SettingsPageView({ pageKey: page.key, searchParams: props?.searchParams }),
  path: page.path,
  meta: { title: page.title, description: page.description },
}))

/** Old settings page paths (before the 6-page layout). Each redirects to the page and tab that now holds the settings. */
export const LEGACY_SETTINGS_VIEWS = Object.entries(LEGACY_SETTINGS_PATHS).map(([path, target]) => ({
  key: `settings-legacy-${path.slice('/settings/'.length)}`,
  Component: async () => redirect(adminHref(target, await getAdminRoot())),
  path,
  meta: { title: 'Settings', description: 'This settings page moved.' },
}))
