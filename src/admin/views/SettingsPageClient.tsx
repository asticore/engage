'use client'

import { AreaHeader } from '@/admin/ui/AreaHeader'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { usePathname, useRouter } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Field } from '@/engine'
import { useAdminLabel, useAdminT } from '@/admin/i18n/AdminUiProvider'
import { UI_STRING_SOURCE, type UiStringKey } from '@/features/uiStrings'
import { EditForm } from './EditForm'
import { WorstPagesCard } from '@/features/pagespeed/ui/WorstPagesCard'
import { TagEditorButton } from '@/features/tracking/editor/TagEditorButton'
import { TrackingDestinations } from '@/features/tracking/editor/TrackingDestinations'
import type { TrackingPageContext } from '@/features/tracking/editor/domains'
import { embedSectionKey, locateSettingsGlobal, parseSettingsHash, type SettingsTab, type LinkSection } from '@/admin/settingsPages'
import type { SectionStatus } from '@/admin/settings/sectionStatus'
import { settingFields } from '@/admin/settings/settingsFields'
import { SETTINGS_DESCRIPTIONS } from '@/components/admin/nav/settingsDescriptions'
import '@/admin/components/edit-collapse.css'
import '@/app/(engage)/settings-tabs.css'
import { withViewTransition } from '@/admin/ui/viewTransition'

export type SettingsPageSection =
  | {
      kind: 'global'
      slug: string
      /** The section's id in `#tab/section` links: the slug, or the section's own key when one global is split on a tab. */
      anchor: string
      label: string
      fields: Field[]
      doc: Record<string, unknown>
      onlyGroups?: string[]
      excludeGroups?: string[]
      onlyFields?: string[]
      switchList?: boolean
      /** Description for this section when it is one part of a global split across tabs. */
      description?: string
      /** True when this section is one part of a split global: it has its own title, and its form saves only its own fields. */
      split?: boolean
      heading?: string
      /** One part of a global that was split into several dropdowns: the first part shows the global's status chip. */
      statusChip?: boolean
      /** This part's own On or Off label, worked out on the server. */
      status?: SectionStatus
    }
  // `pendingKey`: a heavy embedded screen that is not loaded yet; opening its card asks the server for it.
  | (LinkSection & { node?: React.ReactNode; pendingKey?: string })

/** A tab the signed-in user can see: its sections already filtered by permission and feature flags. */
export type SettingsPageTab = Pick<SettingsTab, 'key' | 'label' | 'description' | 'topCard'> & {
  /** Some embedded screens of this tab are not loaded yet: opening the tab asks the server for them. */
  lazy?: boolean
  sections: SettingsPageSection[]
}

interface SettingsPageClientProps {
  page: { key: string; path: string; title: string; description: string }
  tabs: SettingsPageTab[]
  /** Status chips by `global:<slug>` or `link:<label>`, worked out on the server. */
  statuses?: Record<string, SectionStatus>
  /** Domain facts for the tag editor on the Marketing page. */
  trackingContext?: TrackingPageContext
  /** The newest save across this page's globals, from the audit log (admins only; null when none). */
  lastChange?: { by: string | null; at: string } | null
}

/** Fired after a tab click so the hash subscription re-reads the URL (replaceState does not fire hashchange). */
const TAB_SELECT_EVENT = 'settings-tabs:select'

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  window.addEventListener('popstate', onChange)
  window.addEventListener(TAB_SELECT_EVENT, onChange)
  return () => {
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(TAB_SELECT_EVENT, onChange)
  }
}

const readHash = () => window.location.hash
// Server render and hydration both see no hash, so the first tab is shown until the client reads the URL.
const readServerHash = () => ''

const Chip = ({ status }: { status?: SectionStatus }) => (status ? <span className={`settings-chip settings-chip--${status.tone}`}>{status.label}</span> : null)

const embedKey = embedSectionKey
const sectionId = (tab: string, slug: string) => `settings-section-${tab}-${slug}`

/**
 * Client component for settings pages. Renders:
 * - Page title and description
 * - Tabs across the top (the tab is in the URL hash: `#tab`, or `#tab/section` to open one section)
 * - Per tab: a one-line description, then collapsible section cards (one per global's form) and link cards
 * Panels stay mounted and are hidden, so unsaved edits survive a tab switch or a collapse.
 */
function pageTitleOf(page: { title: string }): string {
  return page.title
}

export const SettingsPageClient: React.FC<SettingsPageClientProps> = ({ page, tabs, statuses = {}, trackingContext, lastChange }) => {
  const t = useAdminT()
  const labelFor = useAdminLabel()
  // Page title and description come from the reference table, keyed by page key; English text from settingsPages.ts is the fallback.
  const titleKey = `settings.page.${page.key}.title` as UiStringKey
  const descriptionKey = `settings.page.${page.key}.description` as UiStringKey
  const pageTitle = titleKey in UI_STRING_SOURCE ? t(titleKey) : page.title
  const pageDescription = descriptionKey in UI_STRING_SOURCE ? t(descriptionKey) : page.description
  // Link card text comes from the reference table, keyed by the card label; English text is kept when no key exists.
  const linkText = (cardLabel: string, field: 'label' | 'description', english: string): string => {
    const key = `settings.link.${cardLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}.${field}` as UiStringKey
    return key in UI_STRING_SOURCE ? t(key) : english
  }
  // A global shown in more than one place (split across tabs) remounts after each save, so no part keeps stale values.
  const tabKeys = useMemo(() => tabs.map((tab) => tab.key), [tabs])
  const showTabs = tabs.length >= 2

  const hash = useSyncExternalStore(subscribeToHash, readHash, readServerHash)
  const { tab: activeKey, section: hashSection } = parseSettingsHash(hash, tabKeys)
  const activeTab = tabs.find((tab) => tab.key === activeKey) ?? tabs[0]

  // Old links used a global's slug as the hash (`#integrations`). Send them to the tab and section that hold it now,
  // on this page or on the page it moved to.
  useEffect(() => {
    const raw = hash.startsWith('#') ? hash.slice(1) : hash
    if (!raw || tabKeys.includes(raw.split('/')[0] ?? '')) return
    const found = locateSettingsGlobal(raw)
    if (!found) return
    if (found.path === page.path) {
      window.history.replaceState(null, '', `#${found.tab}/${found.section}`)
      window.dispatchEvent(new Event(TAB_SELECT_EVENT))
      return
    }
    const here = window.location.pathname
    if (here.endsWith(page.path)) window.location.replace(`${here.slice(0, here.length - page.path.length)}${found.path}${window.location.search}#${found.tab}/${found.section}`)
  }, [hash, tabKeys, page.path])

  // Open sections: the first global of every tab starts open, a deep link opens its own, and the person can toggle each one.
  const [openSections, setOpenSections] = useState<Set<string>>(() => {
    const open = new Set<string>()
    for (const tab of tabs) {
      const first = tab.sections.find((s) => s.kind === 'global' || ('node' in s && s.node))
      if (first) open.add(sectionId(tab.key, first.kind === 'global' ? first.anchor : embedKey(first.label)))
    }
    return open
  })
  const toggleSection = (id: string) => {
    setOpenSections((current) => {
      const next = new Set(current)
      if (next.delete(id)) return next
      // One dropdown at a time: opening one closes the others on this tab.
      const inTab = sectionId(activeTab?.key ?? '', '')
      for (const other of next) if (other.startsWith(inTab)) next.delete(other)
      return next.add(id)
    })
  }
  const setAllOpen = (open: boolean) => {
    setOpenSections((current) => {
      const next = new Set(current)
      for (const section of activeTab?.sections ?? []) {
        const isEmbed = section.kind === 'link' && 'node' in section && section.node
        if (section.kind !== 'global' && !isEmbed) continue
        const id = sectionId(activeTab.key, section.kind === 'global' ? section.anchor : embedKey(section.label))
        if (open) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  // A `#tab/section` link opens that section (state adjusted while rendering, once per new link) and scrolls to it.
  const linkedId = activeTab && hashSection ? sectionId(activeTab.key, hashSection) : ''
  const [openedFor, setOpenedFor] = useState('')
  if (linkedId !== openedFor) {
    setOpenedFor(linkedId)
    if (linkedId) setOpenSections((current) => new Set(current).add(linkedId))
  }
  useEffect(() => {
    if (!linkedId) return
    const timer = window.setTimeout(() => document.getElementById(linkedId)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50)
    return () => window.clearTimeout(timer)
  }, [linkedId])

  // Embedded screens load when their tab opens, and heavy ones when their card opens: ask the server for them
  // (`?tabs=`), keeping the hash and scroll.
  const router = useRouter()
  const pathname = usePathname()
  const requested = useRef(new Set<string>())
  useEffect(() => {
    if (!activeTab) return
    const wanted = activeTab.lazy ? [activeTab.key] : []
    for (const section of activeTab.sections) {
      if (section.kind === 'link' && section.pendingKey && openSections.has(sectionId(activeTab.key, section.pendingKey))) wanted.push(activeTab.key, section.pendingKey)
    }
    const fresh = wanted.filter((key) => !requested.current.has(key))
    if (fresh.length === 0) return
    for (const key of fresh) requested.current.add(key)
    const url = new URL(window.location.href)
    const loaded = new Set((url.searchParams.get('tabs') ?? '').split(',').filter(Boolean))
    for (const key of fresh) loaded.add(key)
    url.searchParams.set('tabs', [...loaded].join(','))
    router.replace(`${pathname}${url.search}${url.hash}`, { scroll: false })
  }, [activeTab, openSections, router, pathname])

  // Search: one box over this page's tabs, sections, link cards and field labels. A hit jumps to its tab and section.
  const [query, setQuery] = useState('')
  const index = useMemo(() => {
    const items: { label: string; where: string; text: string; tab: string; section: string; href?: string }[] = []
    for (const tab of tabs) {
      items.push({ label: tab.label, where: pageTitleOf(page), text: `${tab.label} ${tab.description}`.toLowerCase(), tab: tab.key, section: '' })
      for (const section of tab.sections) {
        if (section.kind === 'link') {
          items.push({ label: section.label, where: tab.label, text: `${section.label} ${section.description}`.toLowerCase(), tab: tab.key, section: 'node' in section && section.node ? embedKey(section.label) : '', href: section.type === 'external' ? undefined : section.href })
          continue
        }
        items.push({ label: section.label, where: tab.label, text: `${section.label} ${SETTINGS_DESCRIPTIONS[section.slug] ?? ''}`.toLowerCase(), tab: tab.key, section: section.anchor })
        for (const field of settingFields(section.fields)) {
          if (field.hidden) continue
          const group = field.path.split('.')[0] ?? ''
          if (section.onlyGroups && !section.onlyGroups.includes(group)) continue
          if (section.excludeGroups?.includes(group)) continue
          if (section.onlyFields && !section.onlyFields.includes(group)) continue
          items.push({ label: field.label, where: `${tab.label} > ${section.label}`, text: `${field.label} ${field.description ?? ''}`.toLowerCase(), tab: tab.key, section: section.anchor })
        }
      }
    }
    return items
  }, [tabs, page])
  const needle = query.trim().toLowerCase()
  const results = needle.length < 2 ? [] : index.filter((item) => needle.split(/\s+/).every((word) => item.text.includes(word))).slice(0, 12)
  const goTo = (item: { tab: string; section: string; href?: string }) => {
    setQuery('')
    window.history.replaceState(null, '', `#${item.tab}${item.section ? `/${item.section}` : ''}`)
    window.dispatchEvent(new Event(TAB_SELECT_EVENT))
  }

  // Unsaved dot: a tab is marked when something inside it is edited, and cleared when saved data comes back from the server.
  const [dirtyTabs, setDirtyTabs] = useState<Set<string>>(new Set())
  const savedStamp = tabs.flatMap((tab) => tab.sections.map((s) => (s.kind === 'global' ? String(s.doc?.updatedAt ?? '') : ''))).join('|')
  const [seenStamp, setSeenStamp] = useState(savedStamp)
  if (savedStamp !== seenStamp) {
    setSeenStamp(savedStamp)
    setDirtyTabs(new Set())
  }
  const markDirty = (tabKey: string) => setDirtyTabs((current) => (current.has(tabKey) ? current : new Set(current).add(tabKey)))

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const selectTab = (key: string) => {
    window.history.replaceState(null, '', `#${key}`)
    withViewTransition(() => window.dispatchEvent(new Event(TAB_SELECT_EVENT)))
  }

  // WAI-ARIA tabs pattern: arrows move and activate, Home/End jump to the ends.
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabKeys.length - 1
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    event.preventDefault()
    selectTab(tabKeys[next])
    tabRefs.current[next]?.focus()
  }

  const hasGlobalsInActive = (activeTab?.sections ?? []).some((s) => s.kind === 'global' || ('node' in s && s.node))

  return (
    <div className="settings-page">
      {/* Header */}
      <AreaHeader slug={`settings-${page.key}`}>
        <h1 className="settings-page__title">{pageTitle}</h1>
        <p className="settings-page__description">{pageDescription}</p>
        {lastChange && (
          <p className="settings-page__last-change">
            {lastChange.by ? `Last changed by ${lastChange.by} on ${lastChange.at}` : `Last changed on ${lastChange.at}`}
          </p>
        )}
        <div className="settings-search" role="search">
          <input
            type="search"
            className="settings-search__input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search these settings"
            aria-label="Search these settings"
          />
          {needle.length >= 2 && (
            <ul className="settings-search__results">
              {results.length === 0 && <li className="settings-search__empty">Nothing found on this page. Try the all settings search.</li>}
              {results.map((item, i) => (
                <li key={`${item.tab}-${item.section}-${item.label}-${i}`}>
                  {item.href ? (
                    <AdminLink path={item.href} className="settings-search__hit">
                      <span>{item.label}</span>
                      <span className="settings-search__where">{item.where}</span>
                    </AdminLink>
                  ) : (
                    <button type="button" className="settings-search__hit" onClick={() => goTo(item)}>
                      <span>{item.label}</span>
                      <span className="settings-search__where">{item.where}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </AreaHeader>

      <div className="settings-page__sections">
        <div className="settings-page__section settings-tabs">
          {showTabs && (
            <div role="tablist" aria-label={pageTitle} className="settings-tabs__list">
              {tabs.map((tab, index) => {
                const selected = tab.key === activeTab?.key
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[index] = el
                    }}
                    id={`settings-tab-${tab.key}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    aria-controls={`settings-panel-${tab.key}`}
                    tabIndex={selected ? 0 : -1}
                    className="settings-tabs__tab"
                    onClick={() => selectTab(tab.key)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {tab.label}
                    {dirtyTabs.has(tab.key) && <span className="settings-tabs__dot" role="img" aria-label="Unsaved changes" />}
                  </button>
                )
              })}
            </div>
          )}

          {/* Panels stay mounted and are hidden, so unsaved edits survive a tab switch. */}
          {tabs.map((tab) => {
            const selected = tab.key === activeTab?.key
            const linkSections = tab.sections.filter((s): s is LinkSection => s.kind === 'link' && !('node' in s && s.node))
            return (
              <div
                key={tab.key}
                id={`settings-panel-${tab.key}`}
                role={showTabs ? 'tabpanel' : undefined}
                aria-labelledby={showTabs ? `settings-tab-${tab.key}` : undefined}
                hidden={!selected}
                tabIndex={showTabs ? 0 : undefined}
                className="settings-tabs__panel"
                onInput={(e) => { if (!(e.target as HTMLElement).closest?.('.settings-embed')) markDirty(tab.key) }}
                onChange={(e) => { if (!(e.target as HTMLElement).closest?.('.settings-embed')) markDirty(tab.key) }}
              >
                <div className="settings-tab__intro">
                  <p className="settings-tab__description">{tab.description}</p>
                  {selected && hasGlobalsInActive && (
                    <div className="settings-tab__expand" role="group" aria-label={`${tab.label} sections`}>
                      <button type="button" className="ec-collapse-bar__button" onClick={() => setAllOpen(false)}>
                        Collapse all
                      </button>
                      <button type="button" className="ec-collapse-bar__button" onClick={() => setAllOpen(true)}>
                        Expand all
                      </button>
                    </div>
                  )}
                </div>

                {tab.topCard === 'pagespeed-worst' && <WorstPagesCard />}
                {tab.topCard === 'tracking-tags' && (
                  <div className="settings-page__actions">
                    <TagEditorButton domains={trackingContext?.domains ?? []} currentHost={trackingContext?.currentHost ?? null} adminRoot={trackingContext?.adminRoot ?? '/admin'} siteCurrency={trackingContext?.siteCurrency ?? null} />
                  </div>
                )}
                {tab.topCard === 'tracking-tags' && <TrackingDestinations destinations={trackingContext?.destinations ?? []} />}

                {tab.sections.map((section, sectionIndex) => {
                  const heading = (section as { heading?: string }).heading
                  const previousHeading = sectionIndex > 0 ? (tab.sections[sectionIndex - 1] as { heading?: string }).heading : undefined
                  const renderOne = (): React.ReactNode => {
                  if (section.kind === 'link' && 'node' in section && section.node) {
                    const embedId = sectionId(tab.key, embedKey(section.label))
                    const embedOpen = openSections.has(embedId)
                    if (section.bare) return <div key={embedId} id={embedId} className="settings-embed settings-embed--bare">{section.node}</div>
                    return (
                      <section key={embedId} id={embedId} className={`settings-card${embedOpen ? ' settings-card--open' : ''}`}>
                        <h2 className="settings-card__heading">
                          <button type="button" className="settings-card__toggle" aria-expanded={embedOpen} aria-controls={`${embedId}-body`} onClick={() => toggleSection(embedId)}>
                            <span className="settings-card__chevron" aria-hidden="true" />
                            <span className="settings-card__text">
                              <span className="settings-card__title">{linkText(section.label, 'label', section.label)}<Chip status={statuses[`link:${section.label}`]} /></span>
                              <span className="settings-card__description">{linkText(section.label, 'description', section.description)}</span>
                            </span>
                          </button>
                        </h2>
                        <div id={`${embedId}-body`} hidden={!embedOpen} className="settings-card__body settings-embed">
                          {section.node}
                        </div>
                      </section>
                    )
                  }
                  if (section.kind !== 'global') return null
                  const id = sectionId(tab.key, section.anchor)
                  const open = openSections.has(id)
                  const sectionLabel = section.split ? section.label : labelFor('global', section.slug, section.label)
                  const description = section.description ?? SETTINGS_DESCRIPTIONS[section.slug]
                  return (
                    <section key={section.anchor} id={id} className={`settings-card${open ? ' settings-card--open' : ''}`}>
                      <h2 className="settings-card__heading">
                        <button type="button" className="settings-card__toggle" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => toggleSection(id)}>
                          <span className="settings-card__chevron" aria-hidden="true" />
                          <span className="settings-card__text">
                            <span className="settings-card__title">{sectionLabel}<Chip status={section.status ?? (!section.statusChip && (section.onlyGroups || section.excludeGroups || section.onlyFields) ? undefined : statuses[`global:${section.slug}`])} /></span>
                            {description && <span className="settings-card__description">{description}</span>}
                          </span>
                        </button>
                      </h2>
                      <div id={`${id}-body`} hidden={!open} className="settings-card__body">
                        <EditForm key={section.anchor} doc={section.doc} fields={section.fields} globalSlug={section.slug} onlyGroups={section.onlyGroups} excludeGroups={section.excludeGroups} onlyFields={section.onlyFields} switchList={section.switchList} hideCollapseBar resetSectionTitle={sectionLabel} />
                      </div>
                    </section>
                  )
                  }
                  return (
                    <React.Fragment key={section.kind === 'global' ? `g:${section.anchor}:${sectionIndex}` : `l:${section.label}`}>
                      {heading && heading !== previousHeading && <h2 className="settings-group-heading">{heading}</h2>}
                      {renderOne()}
                    </React.Fragment>
                  )
                })}

                {linkSections.length > 0 && (
                  <div className="settings-page__links">
                    {linkSections.map((section) => section.type === 'external' ? (
                      <a key={`external:${section.href}`} href={section.href} target="_blank" rel="noopener noreferrer" className="settings-page__link-card">
                        <div className="settings-page__link-card-content">
                          <h3 className="settings-page__link-card-title">{linkText(section.label, 'label', section.label)}</h3>
                          <p className="settings-page__link-card-description">{linkText(section.label, 'description', section.description)}</p>
                        </div>
                        <div className="settings-page__link-card-icon" aria-hidden="true">↗</div>
                      </a>
                    ) : (
                      <AdminLink
                        key={`${section.type}:${section.href}`}
                        path={section.href}
                        className="settings-page__link-card"
                      >
                        <div className="settings-page__link-card-content">
                          <h3 className="settings-page__link-card-title">{linkText(section.label, 'label', section.label)}<Chip status={statuses[`link:${section.label}`]} /></h3>
                          <p className="settings-page__link-card-description">{linkText(section.label, 'description', section.description)}</p>
                        </div>
                        <div className="settings-page__link-card-icon">→</div>
                      </AdminLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default SettingsPageClient
