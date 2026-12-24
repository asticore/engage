'use client'

import React from 'react'
import { Hamburger, Link, NavGroup, useNav } from '@/engine/ui'
import { usePathname } from 'next/navigation'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { areaForSlug, type AdminArea } from '@/admin/adminArea'
import type { AreaIconName } from '@/admin/ui/areaIcons'
import { NAV_GROUP_KEYS } from '@/admin/i18n/navKeys'
import type { UiStringKey } from '@/features/uiStrings/keys'

const baseClass = 'nav'

/** Chip colour and icon per sidebar group (its label in navStructure.ts). Any other group gets a folder on the system colour. */
const GROUP_CHIPS: Record<string, { area: AdminArea; icon?: AreaIconName }> = {
  Content: { area: 'create' },
  Shop: { area: 'shop' },
  Users: { area: 'people' },
  Courses: { area: 'create', icon: 'courses' },
  Tools: { area: 'system', icon: 'tools' },
  Settings: { area: 'system' },
}

export type ResolvedNavEntity = {
  slug: string
  label: string
  href: string
  id: string
  /** Sub-heading key (`nav.sub.*`) shown above the first item of its run. */
  section?: string
}

export type ResolvedNavGroup = {
  label: string
  entities: ResolvedNavEntity[]
}

/** Marks the first item of each sub-heading run. A heading shows once per group, even when a custom order splits a run. */
export function withSubheads(entities: ResolvedNavEntity[]): Array<{ entity: ResolvedNavEntity; subhead?: string }> {
  const seen = new Set<string>()
  let previous: string | undefined
  return entities.map((entity) => {
    const section = entity.section
    const show = Boolean(section) && section !== previous && !seen.has(section as string)
    if (section) seen.add(section)
    previous = section
    return show ? { entity, subhead: section } : { entity }
  })
}

/** First letter of a label, for the collapsed rail's per-link badge (see custom.css's `.nav__link-badge`). */
function initialOf(label: string): string {
  return label.trim().charAt(0).toUpperCase() || '?'
}

/**
 * Client half of the custom admin nav.
 *
 * Behaves like the CMS engine's DefaultNavClient with one deliberate difference:
 * groups start COLLAPSED unless the user has explicitly opened them before.
 * The engine passes `isOpen={prefs?.[label]?.open}` which is `undefined` for a
 * group the user has never toggled, and NavGroup treats `undefined` as open.
 * Defaulting that to `false` is what makes every group collapsed on a fresh
 * login while still respecting whatever the user opens afterwards (NavGroup
 * writes their choice back to their saved portal preferences on toggle).
 *
 * Stage 12: every link also renders a small lettered badge
 * (`nav__link-badge`), hidden by CSS unless the sidebar is in its collapsed
 * desktop-rail state - there is no per-entity icon set in this app's nav data
 * to show instead (see custom.css's own comment on `.nav__link-badge`).
 */
export const AdminNavClient: React.FC<{
  groups: ResolvedNavGroup[]
  /** Kept for callers; groups now always start closed and only one stays open. */
  openGroups?: Record<string, boolean>
  /** Ask the server, after load, for the Translations badge count. */
  translationBadge?: boolean
}> = ({ groups, translationBadge = false }) => {
  // Count badges by entity slug, e.g. items still needing translation. Zero or missing shows nothing.
  const [badges, setBadges] = React.useState<Record<string, number>>({})
  React.useEffect(() => {
    if (!translationBadge) return
    let cancelled = false
    fetch('/api/admin-translation-badge', { credentials: 'include' })
      .then((res): Promise<{ count?: number } | null> => (res.ok ? res.json() : Promise.resolve(null)))
      .then((body) => {
        if (!cancelled && body && typeof body.count === 'number' && body.count > 0) setBadges({ translations: body.count })
      })
      .catch((): void => undefined)
    return () => {
      cancelled = true
    }
  }, [translationBadge])
  // Red count on Automations when something there is failing. The server answers only for admins.
  const hasAutomations = groups.some((group) => group.entities.some((entity) => entity.slug === 'settings-automations'))
  const [failing, setFailing] = React.useState(0)
  React.useEffect(() => {
    if (!hasAutomations) return
    fetch('/api/admin-automations?health=1', { credentials: 'include' })
      .then((res): Promise<{ failing?: number } | null> => (res.ok ? res.json() : Promise.resolve(null)))
      .then((body) => setFailing(body?.failing ?? 0))
      .catch((): void => undefined)
  }, [hasAutomations])
  const pathname = usePathname()
  // Accordion: label of the one open group, or null. Starts closed on every load.
  const [openLabel, setOpenLabel] = React.useState<string | null>(null)
  const t = useAdminT()
  const groupText = (label: string): string => {
    const key = NAV_GROUP_KEYS[label]
    return key ? t(key) : label
  }

  const renderEntity = (entity: ResolvedNavEntity, entityKey: string) => {
    const isActive = pathname.startsWith(entity.href) && ['/', undefined].includes(pathname[entity.href.length])

    const label = (
      <React.Fragment>
        <span className={`${baseClass}__link-badge`} aria-hidden="true">
          {initialOf(entity.label)}
        </span>
        <span className={`${baseClass}__link-label`}>{entity.label}</span>
        {entity.slug === 'settings-automations' && failing > 0 ? (
          <span aria-label={`${failing} failing`} style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 600, borderRadius: 999, padding: '0 7px', background: '#b91c1c', color: '#fff' }}>
            {failing}
          </span>
        ) : null}
        {badges[entity.slug] ? (
          <span className={`${baseClass}__link-count`} aria-label={`${badges[entity.slug]} to do`} style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 600, borderRadius: 999, padding: '0 7px', background: 'var(--theme-warning-500, #d97706)', color: '#fff' }}>
            {badges[entity.slug]}
          </span>
        ) : null}
      </React.Fragment>
    )

    const className = `${baseClass}__link${isActive ? ` ${baseClass}__link--active` : ''}`
    const area = isActive ? areaForSlug(entity.slug) : undefined

    if (pathname === entity.href) {
      return (
        <div aria-current="page" className={className} data-area={area} id={entity.id} key={entityKey}>
          {label}
        </div>
      )
    }

    return (
      <Link className={className} data-area={area} href={entity.href} id={entity.id} key={entityKey} prefetch={false}>
        {label}
      </Link>
    )
  }

  return (
    <React.Fragment>
      {groups.map((group) => (
        <NavGroup
          key={group.label}
          {...(GROUP_CHIPS[group.label] ?? { area: 'system', icon: 'other' })}
          label={groupText(group.label)}
          isOpen={openLabel === group.label}
          onToggle={() => setOpenLabel((prev) => (prev === group.label ? null : group.label))}
        >
          {withSubheads(group.entities).map(({ entity, subhead }) => (
            <React.Fragment key={entity.slug}>
              {subhead ? <p className={`${baseClass}__subhead`}>{t(subhead as UiStringKey)}</p> : null}
              {renderEntity(entity, entity.slug)}
            </React.Fragment>
          ))}
        </NavGroup>
      ))}
    </React.Fragment>
  )
}

/**
 * Top-of-sidebar link back to the portal dashboard. Sits above the groups so
 * there is always a one-click route home, whatever you have drilled into.
 */
export const AdminNavDashboardLink: React.FC<{ href: string }> = ({ href }) => {
  const pathname = usePathname()
  const t = useAdminT()
  const isActive = pathname === href || pathname === `${href}/`

  return (
    <Link
      className={`ac-nav-dashboard ${isActive ? 'ac-nav-dashboard--active' : ''}`}
      data-area="home"
      href={href}
      id="nav-dashboard"
      prefetch={false}
    >
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
        <rect x="9" y="1.5" width="5.5" height="5.5" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
        <rect x="1.5" y="9" width="5.5" height="5.5" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
        <rect x="9" y="9" width="5.5" height="5.5" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
      </svg>
      <span>{t('nav.dashboard')}</span>
    </Link>
  )
}

/**
 * Equivalent of the CMS engine's internal NavWrapper. Re-implemented here
 * because the engine's Next integration does not export it, but the pieces it depends on
 * (the `useNav` context) are public.
 *
 * Stage 12: also carries the desktop collapsed-rail state (`--collapsed`),
 * independent of the mobile `--open`/`--hydrated` modifiers this already had.
 */
export const AdminNavShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { collapsed, hydrated, isMobile, navOpen, navRef, shouldAnimate } = useNav()

  const className = [
    baseClass,
    navOpen && `${baseClass}--open`,
    collapsed && !isMobile && `${baseClass}--collapsed`,
    shouldAnimate && `${baseClass}--animate`,
    hydrated && `${baseClass}--hydrated`,
  ]
    .filter(Boolean)
    .join(' ')

  // Desktop: the sidebar is as tall as the page and its content sticks while the page scrolls, so the
  // page has the only scrollbar. A menu taller than the window sticks by its bottom edge once scrolled
  // to it (negative top), a shorter one sticks at the top. The CSS reads --nav-stick-top.
  React.useEffect(() => {
    const el = navRef.current
    if (!el) return
    const update = (): void => {
      el.style.setProperty('--nav-stick-top', `${Math.min(0, window.innerHeight - el.offsetHeight)}px`)
    }
    update()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(el)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [navRef])

  return (
    // navOpen's initial value comes from a client-only viewport check (see
    // NavContext's getInitialNavOpen) that the server render can't perform,
    // so the very first client render can legitimately disagree with the
    // server-rendered class here - suppressed rather than "fixed", same as
    // MediaGalleryGrid's tile-size preference.
    <aside className={className} inert={!navOpen && isMobile ? true : undefined} suppressHydrationWarning>
      <div className={`${baseClass}__scroll`} ref={navRef}>
        {children}
      </div>
    </aside>
  )
}

/** Mobile-only close button, equivalent to the CMS engine's internal NavHamburger. */
export const AdminNavHamburger: React.FC = () => {
  const { navOpen, setNavOpen } = useNav()

  return (
    <button
      className={`${baseClass}__mobile-close`}
      onClick={() => setNavOpen(false)}
      tabIndex={!navOpen ? -1 : undefined}
      type="button"
    >
      <Hamburger isActive />
    </button>
  )
}
