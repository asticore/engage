/**
 * View tab definitions and resolution for different collections.
 * Media: gallery and list
 * Events: calendar and list
 * Pages: list (tree arrives later)
 * Others: list only
 */

export type ViewTab = {
  view: 'list' | 'gallery' | 'calendar' | 'tree'
  label: string
}

export const VIEW_TABS: Record<string, ViewTab[]> = {
  media: [
    { view: 'gallery', label: 'Gallery' },
    { view: 'list', label: 'List' },
  ],
  events: [
    { view: 'calendar', label: 'Calendar' },
    { view: 'list', label: 'List' },
  ],
  pages: [
    { view: 'list', label: 'List' },
    { view: 'tree', label: 'Tree' },
    { view: 'calendar', label: 'Calendar' },
  ],
  // Content calendar (Task 52): scheduled and published items by day. Events keep their own calendar above.
  posts: [
    { view: 'list', label: 'List' },
    { view: 'calendar', label: 'Calendar' },
  ],
  courses: [
    { view: 'list', label: 'List' },
    { view: 'calendar', label: 'Calendar' },
  ],
  products: [
    { view: 'list', label: 'List' },
    { view: 'calendar', label: 'Calendar' },
  ],
}

/**
 * Resolve the active tab for a collection.
 * Returns the first tab by default if view is not found.
 */
export function resolveActiveTab(
  tabs: ViewTab[],
  requestedView?: string,
): ViewTab {
  if (requestedView) {
    const found = tabs.find((t) => t.view === requestedView)
    if (found) return found
  }
  return tabs[0]
}

/* -------------------------------------------------------------------------- */
/* Section tabs: a second screen on the same list page                         */
/* -------------------------------------------------------------------------- */

/**
 * Events, Forms and A/B tests each have a second screen beside their normal
 * list: all RSVPs, all submissions, all results. They are shown as a real tab
 * bar at the top of the list page (see ListSectionTabs). The selected tab is
 * `?tab=<key>`; the first tab is the default and leaves the URL clean.
 *
 * Kept free of React and of server-only imports so the list view, the client
 * tab bar and the tests share one definition.
 */
export type SectionTab = {
  key: string
  label: string
  /** The collection whose read permission opens the tab. Omit for the list itself. */
  collection?: string
  /** Shown instead of the panel (and as the tab's tooltip) when the signed-in user may not open it. */
  deniedReason: string
  /** The tab is left out while this feature is switched off (a key of FEATURES in `@/features/registry`). */
  feature?: string
}

export const SECTION_TABS: Record<string, SectionTab[]> = {
  forms: [
    { key: 'forms', label: 'Forms', deniedReason: '' },
    {
      key: 'submissions',
      label: 'Submissions',
      collection: 'form-submissions',
      deniedReason: 'Your role cannot read form submissions. Ask an administrator to give your role Read on Form Submissions.',
    },
  ],
  events: [
    { key: 'events', label: 'Events', deniedReason: '' },
    {
      key: 'rsvps',
      label: 'RSVPs',
      collection: 'event-rsvps',
      deniedReason: 'Seeing RSVPs needs the Event RSVPs read permission on your role. Guest names and emails also need View guest details.',
    },
  ],
  redirects: [
    { key: 'redirects', label: 'Redirects', deniedReason: '' },
    {
      key: 'not-found',
      label: '404s',
      collection: 'redirects',
      deniedReason: 'Your role cannot read redirects. Ask an administrator to give your role Read on Redirects.',
    },
  ],
  // Users: everyone with an account. Membership tiers sit beside the list while the Members feature is on.
  users: [
    { key: 'users', label: 'Users', deniedReason: '' },
    {
      key: 'tiers',
      label: 'Membership tiers',
      collection: 'membership-tiers',
      feature: 'members',
      deniedReason: 'Your role cannot read membership tiers. Ask an administrator to give your role Read on Membership tiers.',
    },
  ],
  'ab-tests': [
    { key: 'tests', label: 'Tests', deniedReason: '' },
    {
      key: 'results',
      label: 'Results',
      collection: 'ab-tests',
      deniedReason: 'Your role cannot read A/B tests.',
    },
  ],
}

/** What the signed-in user may do, as the list page knows it. */
export type SectionAccess = {
  isAdmin: boolean
  canRead: (collection: string) => boolean
  canUpdate: (collection: string) => boolean
  /** Feature switches (key to on or off). A tab that names a feature is left out when it is not on. Omit to show every tab. */
  features?: Record<string, boolean>
}

export type ResolvedSectionTab = SectionTab & {
  /** False when the user may not open the tab. The tab still shows, disabled, with `deniedReason`. */
  allowed: boolean
  /** The collection's default tab (the first one): the list itself. */
  primary: boolean
}

/** The section tabs for a collection, each marked allowed or not. Empty for a collection without any. */
export function resolveSectionTabs(slug: string, access: SectionAccess): ResolvedSectionTab[] {
  const tabs = Object.prototype.hasOwnProperty.call(SECTION_TABS, slug) ? SECTION_TABS[slug] : undefined
  if (!tabs) return []
  const shown = tabs.filter((tab) => !tab.feature || !access.features || access.features[tab.feature] === true)
  return shown.map((tab, index) => {
    let allowed = true
    if (!access.isAdmin) {
      if (tab.collection && !access.canRead(tab.collection)) allowed = false
    }
    return { ...tab, allowed, primary: index === 0 }
  })
}

/** The tab named by `?tab=`, or the first one when it is missing or unknown. */
export function resolveSectionTab(tabs: ResolvedSectionTab[], requested?: string | null): ResolvedSectionTab {
  const found = requested ? tabs.find((tab) => tab.key === requested) : undefined
  return found ?? tabs[0]
}

/** The query string value for a tab: nothing for the first tab, so the plain list URL stays clean. */
export function sectionTabParam(tab: Pick<ResolvedSectionTab, 'key' | 'primary'>): string | null {
  return tab.primary ? null : tab.key
}

/** Element ids shared by the tab bar (client) and the list page (server). Kept here: a server component cannot call functions exported from a 'use client' file. */
export const sectionTabId = (key: string): string => `lst-tab-${key}`
export const SECTION_PANEL_ID = 'lst-panel'

// Rebuild marker: the earlier deploy was built before the section tab id fix landed.
