import { getCloudflareContext } from '@opennextjs/cloudflare'
import { drizzle } from 'drizzle-orm/d1'
import { crawlOverviewFor, type CrawlOverview } from '@/features/seo/crawl/store'
import { SNIPPET_BY_ID } from '@/features/seo/snippets'
import { AddSeveralPages } from '@/features/bulkCreate/AddSeveralPages.nossr'
import { UsersBulkBar } from './UsersBulkBar.nossr'
import { MemberImportDialog } from '@/features/members/MemberImportDialog.nossr'
import { MembershipTiersTab } from '@/features/members/admin/MembershipTiersTab'
import { MEMBERSHIP_TIERS_SLUG, MEMBERSHIPS_SLUG } from '@/features/members/slugs'
import { getFeatureFlags } from '@/utilities/features'
import { BAN_MARKER } from '@/features/security/userBans'
import type { Where } from '@/engine'
import { adminHref } from '@/features/security/adminPath'
import { domainScopeWhere } from '@/features/domains/access'
import { resolveAdminSite } from '@/features/domains/adminSite'
import { loadFormUsage, withUsageLinks } from '@/features/forms/pageUsageServer'
import { FormUsageCell, type FormUsageLink } from './FormUsage'
import { getAdminRoot } from '@/features/security/settings'
import { adminLabel } from '@/features/uiStrings'
import { adminCollectionPath } from '@/admin/adminPaths'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getAdminContext, getCollectionConfig, hasAdminPanelAccess } from '@/admin/auth'
import { AreaHeader } from '@/admin/ui/AreaHeader'
import { EmptyState } from '@/admin/ui/EmptyState'
import { areaForSlug } from '@/admin/adminArea'
import { resolveCellFormatter } from '@/admin/cellRegistry'
import {
  parseListSearchParams,
  deriveColumns,
  getListDefaults,
  buildFindArgs,
  serializeListState,
  resolveVisibleColumns,
  type ListState,
  type ColumnDef,
} from '@/admin/list/listQuery'
import { loadListPrefs, type ListPrefs } from '@/admin/list/listPrefs'
import { ListToolbar } from './ListToolbar.nossr'
import { formatCellValue } from '@/admin/list/cellFormatting'
import { findColumnField, csvQueryFromSearchParams } from '@/admin/list/csvExport'
import { SECTION_PANEL_ID, VIEW_TABS, resolveActiveTab, resolveSectionTab, resolveSectionTabs, sectionTabId, type ViewTab } from '@/admin/list/viewTabs'
import { ListSectionTabs } from './ListSectionTabs'
import { resolveComponent } from '@/admin/componentRegistry'
import { AllSubmissionsTab } from './results/AllSubmissionsTab'
import { AllRsvpsTab } from './results/AllRsvpsTab'
import { ABResultsOverview } from './results/ABResultsOverview'
import { NotFoundsTab } from '@/features/redirects/admin/NotFoundsTab.nossr'
import { loadNotFoundTab, type PageFinder } from '@/features/redirects/notFoundAdmin'
import { MediaGalleryView } from '@/views/media/MediaGalleryView'
import { NewFormButton } from './NewFormButton'
import { EventsCalendarView } from '@/views/events/EventsCalendarView'
import { PagesTreeView } from './PagesTreeView'
import { ContentCalendar } from '@/features/schedule/ContentCalendar.nossr'
import { breadcrumbTitle } from '@/features/pagesTree/breadcrumb'
import { ListRowActions } from './ListRowActions.nossr'
import { getSecuritySettings } from '@/features/security/settings'
import { shouldShowRowActions } from '@/admin/list/quickEdit'
import { PageSpeedBadge } from '@/features/pagespeed/ui/PageSpeedBadge'
import { orderNameSearchBranches } from '@/features/ecommerce/server/orderSearch'
import { BulkActionsBar } from '@/features/editScreens/admin/BulkActionsBar'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { actionRefusal } from '@/features/editScreens/bulk'
import { bulkPermissions, isBulkCollection } from '@/features/editScreens/authors'
import '@/features/editScreens/admin/edit-screens.css'

/** Old list screens for results, and the tab that replaces each one. */
const LEGACY_LIST_TABS: Record<string, { collection: string; tab: string }> = {
  'event-rsvps': { collection: 'events', tab: 'rsvps' },
  'form-submissions': { collection: 'forms', tab: 'submissions' },
}
/** Orders and the raw records behind them. Only Orders is in the sidebar; the others are links above these lists. */
const ORDER_RECORD_LISTS = ['orders', 'transactions', 'carts', 'addresses']
/** Ads lists, and the Monetize tab that replaces each one. */
const MONETIZE_LIST_TABS: Record<string, string> = { 'ad-units': 'units', 'ad-placements': 'placements' }
/** Collections that carry "Available on domains", so the site switcher narrows them. */
const SITE_FILTERED_COLLECTIONS = new Set(['pages', 'posts', 'products'])

export async function ListView({
  collectionSlug,
  searchParams = {},
}: {
  collectionSlug: string
  searchParams?: Record<string, string | string[] | undefined>
}) {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  // The separate RSVP and submission lists were replaced by the RSVPs and Submissions tabs on the Events and
  // Forms lists. Old links go to the tab; the per-entry edit pages are unchanged.
  const legacy = LEGACY_LIST_TABS[collectionSlug]
  if (legacy) redirect(`${adminCollectionPath(legacy.collection, await getAdminRoot())}?tab=${legacy.tab}`)

  // Ad units and placements are tabs on the Monetize screen now. Edit pages are unchanged.
  const monetizeTab = MONETIZE_LIST_TABS[collectionSlug]
  if (monetizeTab) redirect(`${adminHref('/monetize', await getAdminRoot())}?tab=${monetizeTab}`)

  const collection = getCollectionConfig(context.engine, collectionSlug)
  if (!collection) notFound()
  if (!context.permissions.collections?.[collectionSlug]?.read) {
    return <p>You don&apos;t have access to {collectionSlug}.</p>
  }

  // Users: the Membership tiers tab and the membership column and bulk tools need the Members feature on.
  const membersOn = collectionSlug === 'users' ? (await getFeatureFlags()).members === true : false

  // Section tabs (Forms | Submissions, Events | RSVPs, Tests | Results): the tab bar sits above everything.
  const sectionTabs = resolveSectionTabs(collectionSlug, {
    features: { members: membersOn },
    isAdmin: context.isAdmin,
    canRead: (slug) => (slug === 'event-rsvps' ? context.isAdmin || context.can('event-rsvps', 'read') : Boolean(context.permissions.collections?.[slug]?.read)),
    canUpdate: (slug) => Boolean(context.permissions.collections?.[slug]?.update),
  })
  const requestedTab = typeof searchParams.tab === 'string' ? searchParams.tab : null
  const activeSection = sectionTabs.length > 0 ? resolveSectionTab(sectionTabs, requestedTab) : null
  const ui = await getAdminUi()
  const sectionLabel = adminLabel('collection', collectionSlug, typeof collection.labels?.plural === 'string' ? collection.labels.plural : collectionSlug, ui)
  const tabBar = activeSection ? (
    <ListSectionTabs
      activeKey={activeSection.key}
      label={`${sectionLabel} sections`}
      tabs={sectionTabs.map((tab) => ({ key: tab.key, label: tab.label, allowed: tab.allowed, primary: tab.primary, deniedReason: tab.deniedReason }))}
    />
  ) : null

  if (activeSection && !activeSection.primary) {
    let panel: ReactNode
    if (!activeSection.allowed) {
      panel = <p className="lst-denied" role="status">{activeSection.deniedReason}</p>
    } else if (collectionSlug === 'forms') {
      const forms = await context.engine.find({ collection: 'forms', depth: 0, limit: 200, sort: 'title', lite: true, user: context.user }).catch(() => ({ docs: [] as unknown[] }))
      panel = <AllSubmissionsTab forms={forms.docs.map((doc) => ({ id: (doc as { id: number }).id, title: String((doc as { title?: unknown }).title ?? `Form #${(doc as { id: number }).id}`) }))} />
    } else if (collectionSlug === 'events') {
      const events = await context.engine.find({ collection: 'events', depth: 0, limit: 200, sort: '-startDate', lite: true, user: context.user }).catch(() => ({ docs: [] as unknown[] }))
      panel = <AllRsvpsTab events={events.docs.map((doc) => ({ id: (doc as { id: number }).id, title: String((doc as { title?: unknown }).title ?? `Event #${(doc as { id: number }).id}`) }))} />
    } else if (collectionSlug === 'users') {
      const tiers = await context.engine.find({ collection: MEMBERSHIP_TIERS_SLUG, depth: 0, limit: 200, sort: 'rank', user: context.user }).catch(() => ({ docs: [] as unknown[] }))
      panel = <MembershipTiersTab canCreate={Boolean(context.permissions.collections?.[MEMBERSHIP_TIERS_SLUG]?.create)} tiers={tiers.docs as never} />
    } else if (collectionSlug === 'redirects') {
      const canReadPages = context.isAdmin || context.can('pages', 'read')
      panel = <NotFoundsTab rows={await loadNotFoundTab(context.engine as unknown as PageFinder, canReadPages)} />
    } else {
      panel = <ABResultsOverview engine={context.engine} user={context.user} />
    }
    return (
      <div className="list-view">
        <AreaHeader slug={collectionSlug}>
          <h1>{sectionLabel}</h1>
        </AreaHeader>
        {tabBar}

        <div key={activeSection.key} aria-labelledby={sectionTabId(activeSection.key)} className="lst-panel ac-enter" id={SECTION_PANEL_ID} role="tabpanel">
          {panel}
        </div>
      </div>
    )
  }

  // Parse URL search params
  const urlState = parseListSearchParams(searchParams)

  // Load saved user preferences
  const savedPrefs = await loadListPrefs(context.engine, context.user, collectionSlug)

  // Get defaults for this collection
  const useAsTitle = (collection.admin as { useAsTitle?: string } | undefined)?.useAsTitle
  const defaults = getListDefaults(collectionSlug, useAsTitle, (collection.admin as { defaultColumns?: string[] } | undefined)?.defaultColumns)

  // Effective state: URL > saved pref > default
  const effectiveState: ListState = {
    q: urlState.q || '',
    sort: urlState.sort || savedPrefs.sort || defaults.sort,
    limit: urlState.limit || savedPrefs.limit || defaults.limit,
    page: urlState.page,
    cols: urlState.cols || savedPrefs.cols || null,
    view: urlState.view || savedPrefs.view || null,
    filters: urlState.filters,
  }

  // Derive all possible columns from collection fields
  const hasDrafts = Boolean((collection.versions as { drafts?: boolean } | undefined)?.drafts)
  const seoOverview = ['pages', 'posts', 'products', 'events'].includes(collectionSlug)
  // Virtual column (no stored field): snippet types and check counts from the last site audit, shown for pages, posts, products and events.
  const allColumns = [
    ...deriveColumns(collection.fields, { drafts: hasDrafts, collectionSlug }),
    ...(seoOverview ? [{ name: 'seoSnippets', label: 'Snippets and checks', type: 'text', sortable: false, filterable: false }] : []),
  ]

  // Resolve which columns should be visible
  const { visibleColumns, visibleNames } = resolveVisibleColumns(
    allColumns,
    effectiveState.cols,
    savedPrefs.cols,
    defaults.columns,
  )

  // Build find args for engine query (orders also match a customer's name in the search box)
  const extraSearch = collectionSlug === 'orders' && effectiveState.q ? await orderNameSearchBranches(effectiveState.q) : []
  const findArgs = buildFindArgs({
    collection: collectionSlug,
    urlParams: effectiveState,
    allColumns,
    extraSearch,
  })

  // Trash (pages, posts, events, products): the list hides trashed items; ?trash=1 shows only them. Orders have no trash.
  const bulkCollection = isBulkCollection(collectionSlug) ? collectionSlug : null
  // Only collections with a trashedAt field can be trashed; Products has none, so the trash filter made its list fail with a 500.
  const hasTrash = bulkCollection !== null && bulkCollection !== 'orders' && collection.fields.some((field) => (field as { name?: string }).name === 'trashedAt')
  const trashView = hasTrash && searchParams.trash === '1'
  const trashClause = hasTrash ? { trashedAt: { exists: trashView } } : null
  // Users: a Banned filter (a ban rides on the sign-in lock marker, see features/security/userBans.ts).
  const bannedView = collectionSlug === 'users' && searchParams.status === 'banned'
  const bannedClause: Where | null = bannedView ? { loginAttempts: { greater_than: BAN_MARKER - 1 } } : null
  // Orders: a Ready for pickup filter (local pickup orders the shop has marked ready to collect).
  const pickupView = collectionSlug === 'orders' && searchParams.status === 'ready-pickup'
  // Orders: Delivery problem (a parcel whose tracking reached the exception status, see ecom/lib/tracking.ts).
  const problemView = collectionSlug === 'orders' && searchParams.status === 'delivery-problem'
  // Orders: Delayed (shipped over a week ago and still processing, which means no parcel has been delivered; delivered orders complete themselves).
  const delayedView = collectionSlug === 'orders' && searchParams.status === 'delayed'
  const pickupClause: Where | null = pickupView
    ? { readyForPickup: { equals: true } }
    : problemView
      ? { shipments: { like: '"status":"exception"' } }
      : delayedView
        ? { and: [{ status: { equals: 'processing' } }, { shippedAt: { less_than: new Date(Date.now() - 7 * 86_400_000).toISOString() } }] }
        : null
  const baseWhere = trashClause ? (findArgs.where ? { and: [findArgs.where, trashClause] } : trashClause) : findArgs.where
  const extraClause = bannedClause ?? pickupClause
  const listWhere = extraClause ? (baseWhere ? { and: [baseWhere, extraClause] } : extraClause) : baseWhere
  const trashCount = hasTrash
    ? await context.engine.count({ collection: collectionSlug, where: { trashedAt: { exists: true } } as Where, user: context.user }).then((r) => r.totalDocs).catch(() => 0)
    : 0

  // Site switcher: pages, posts and products show the chosen site plus shared content (features/domains/adminSite.ts).
  const siteHost = SITE_FILTERED_COLLECTIONS.has(collectionSlug) ? (await resolveAdminSite(context.engine, context.user as never)).host : null
  const siteClause = siteHost ? domainScopeWhere([siteHost]) : null
  const scopedWhere = siteClause ? (listWhere ? { and: [listWhere, siteClause] } : siteClause) : listWhere

  // These lists show plain columns, and the tree and calendar views read their own data, so the extra reads for block,
  // array and relationship tables (about 40 per page) are skipped for them.
  const liteRead = ['pages', 'posts', 'products', 'forms'].includes(collectionSlug)

  // Execute find
  const result = await context.engine.find({
    collection: collectionSlug,
    lite: liteRead,
    where: scopedWhere as Where,
    sort: findArgs.sort,
    page: findArgs.page,
    limit: findArgs.limit,
    user: context.user,
    // Depth 1 loads every related document in full (each with its own block tables). Only needed when a shown column is a relationship or upload.
    depth: liteRead && !visibleColumns.some((column) => column.type === 'relationship' || column.type === 'upload') ? 0 : 1,
  })

  // Snippet types and check counts from the last site audit, only when that column is shown.
  let crawlByDoc = new Map<number, CrawlOverview>()
  if (seoOverview && visibleColumns.some((c) => c.name === 'seoSnippets')) {
    try {
      const { env } = await getCloudflareContext({ async: true })
      const ids = result.docs.map((doc) => Number((doc as { id?: unknown } | null)?.id)).filter((n) => Number.isInteger(n))
      crawlByDoc = await crawlOverviewFor(drizzle(env.D1) as never, collectionSlug, ids)
    } catch {
      // No D1 binding or no crawl tables yet: the cells show a dash.
    }
  }

  // For pages collection, fetch parent info for breadcrumb titles
  const parentsByPageId: Record<number | string, { title?: string; parent?: number | string | null } | undefined> = {}
  if (collectionSlug === 'pages' && visibleColumns.some((c) => c.name === 'title')) {
    const pageIds = result.docs
      .map((doc) => (doc as { id?: unknown } | null)?.id)
      .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')

    if (pageIds.length > 0) {
      try {
        const parentPages = await context.engine.find({
          collection: 'pages',
          where: {} as Where,
          user: context.user,
          depth: 0,
          limit: 1000,
          // Only title and parent are used here: skip the block table reads for up to 1000 pages.
          lite: true,
        })
        for (const page of parentPages.docs || []) {
          const p = page as { id: number | string; title?: string; parent?: number | string | null }
          parentsByPageId[p.id] = { title: p.title, parent: p.parent }
        }
      } catch (err) {
        console.error('Error fetching page parents for breadcrumbs:', err)
      }
    }
  }

  // Forms are designed in the visual editor. The Forms list has its own "New form" button (a blank draft opened in the builder),
  // not the generic Create; existing forms stay editable and their id, embed and submit URL never change.
  const canCreate = collectionSlug !== 'forms' && context.permissions.collections?.[collectionSlug]?.create
  const canUpdate = context.permissions.collections?.[collectionSlug]?.update
  const showRowActions = shouldShowRowActions(collectionSlug, hasDrafts)
  // "Sign in as" on customer rows of the Users list, for admins, when the feature is switched on.
  const signInAsMaxMinutes =
    collectionSlug === 'users' && context.isAdmin
      ? await getSecuritySettings(context.engine).then((s) => (s.impersonation.enabled ? s.impersonation.maxMinutes : null))
      : null
  const showActionsCell = showRowActions || signInAsMaxMinutes !== null
  const label = adminLabel('collection', collectionSlug, typeof collection.labels?.plural === 'string' ? collection.labels.plural : collectionSlug, ui)

  // The one number in the header band: orders so far today (UTC days, like the Home charts), or the size of an unfiltered list.
  const plainList = !effectiveState.q && effectiveState.filters.length === 0 && !trashView && !extraClause
  let headerStat: { value: number; label: string } | null = null
  if (collectionSlug === 'orders') {
    const since = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`
    const today = await context.engine
      .count({ collection: 'orders', where: { createdAt: { greater_than_equal: since } } as Where, user: context.user })
      .catch((): null => null)
    if (today) headerStat = { value: today.totalDocs, label: ui.t(today.totalDocs === 1 ? 'list.stat.orderToday' : 'list.stat.ordersToday') }
  } else if (plainList && result.totalDocs > 0) {
    headerStat = { value: result.totalDocs, label: ui.t('list.stat.inTotal') }
  }

  const recordLinks: { slug: string; label: string; href: string }[] = []
  if (ORDER_RECORD_LISTS.includes(collectionSlug)) {
    const root = await getAdminRoot()
    for (const slug of ORDER_RECORD_LISTS) {
      const config = getCollectionConfig(context.engine, slug)
      if (!config || !context.permissions.collections?.[slug]?.read) continue
      recordLinks.push({ slug, label: adminLabel('collection', slug, typeof config.labels?.plural === 'string' ? config.labels.plural : slug, ui), href: adminCollectionPath(slug, root) })
    }
  }

  const bulkPerms = bulkCollection ? bulkPermissions(context as never, bulkCollection) : null
  const showUserBulk = collectionSlug === 'users' && context.isAdmin
  const showBulk = showUserBulk || (bulkPerms !== null && (bulkPerms.update || bulkPerms.publish || bulkPerms.delete))
  const trashQs: Record<string, string> = trashView ? { trash: '1' } : {}

  // Resolve view tabs and active tab
  const viewTabs = VIEW_TABS[collectionSlug as keyof typeof VIEW_TABS] || [{ view: 'list', label: 'List' }]
  const activeTab = resolveActiveTab(viewTabs, effectiveState.view)

  // Total pages calculation
  const totalPages = Math.ceil((result.totalDocs || 0) / effectiveState.limit)
  const hasPrevPage = effectiveState.page > 1
  const hasNextPage = effectiveState.page < totalPages

  // Users (Members on, admins): each shown user's newest membership as "Tier (status)", for a Membership column.
  const bulkTiers: Array<{ id: number; name: string }> = []
  const membershipByUser = new Map<string, string>()
  const showMembershipColumn = collectionSlug === 'users' && membersOn && context.isAdmin
  if (showMembershipColumn) {
    const tierDocs = await context.engine.find({ collection: MEMBERSHIP_TIERS_SLUG, depth: 0, limit: 200, sort: 'rank', overrideAccess: true }).catch(() => ({ docs: [] as unknown[] }))
    for (const t of tierDocs.docs as Array<{ id: number; name?: unknown }>) bulkTiers.push({ id: Number(t.id), name: String(t.name ?? `Tier #${t.id}`) })
  }
  if (showMembershipColumn && result.docs.length > 0) {
    const ids = result.docs.map((doc) => Number((doc as { id?: unknown }).id)).filter((n) => Number.isInteger(n))
    const found = await context.engine
      .find({ collection: MEMBERSHIPS_SLUG, where: { user: { in: ids } } as Where, sort: '-id', limit: 500, depth: 1, overrideAccess: true })
      .catch(() => ({ docs: [] as unknown[] }))
    for (const raw of found.docs) {
      const m = raw as { user?: unknown; tier?: unknown; status?: unknown }
      const userId = String(m.user && typeof m.user === 'object' ? (m.user as { id?: unknown }).id : m.user)
      if (membershipByUser.has(userId)) continue
      const tierName = m.tier && typeof m.tier === 'object' ? String((m.tier as { name?: unknown }).name ?? '') : ''
      membershipByUser.set(userId, `${tierName || 'Member'} (${String(m.status ?? '')})`)
    }
  }

  // Forms: which pages use each form, as a "Used on" column in the list, and a warning on forms that share a name.
  let formUsage: { byId: Map<string, FormUsageLink[]>; duplicateTitles: Set<string> } | null = null
  if (collectionSlug === 'forms') {
    const formDocs = await context.engine.find({ collection: 'forms', depth: 0, limit: 200, sort: 'title', lite: true, user: context.user }).catch(() => ({ docs: [] as unknown[] }))
    const forms = formDocs.docs.map((doc) => {
      const row = doc as { id: number | string; title?: unknown; embedKey?: unknown }
      return { id: row.id, title: String(row.title ?? `Form #${row.id}`), embedKey: typeof row.embedKey === 'string' ? row.embedKey : null }
    })
    const usage = await loadFormUsage(context.engine, context.user, forms)
    const root = await getAdminRoot()
    const statusLabels = { published: ui.t('formUsage.published'), draft: ui.t('formUsage.draft') }
    const seen = new Map<string, number>()
    for (const form of forms) seen.set(form.title.trim().toLowerCase(), (seen.get(form.title.trim().toLowerCase()) ?? 0) + 1)
    formUsage = {
      byId: new Map(forms.map((form) => [String(form.id), withUsageLinks(usage[String(form.id)] ?? [], root, statusLabels)])),
      duplicateTitles: new Set([...seen].filter(([, count]) => count > 1).map(([title]) => title)),
    }
  }

  // A list with nothing in it says why: no match, an empty trash, or nothing added yet.
  const narrowed = Boolean(effectiveState.q || effectiveState.filters.length > 0 || extraClause)
  const emptyArt = collectionSlug === 'courses' ? 'courses' : areaForSlug(collectionSlug)
  const things = ui.locale === 'en' ? label.toLowerCase() : label
  const emptyList = trashView ? (
    <EmptyState art={emptyArt} title={ui.t('list.trashEmpty')} />
  ) : narrowed ? (
    <EmptyState
      art={emptyArt}
      title={ui.t('list.emptyNoMatch')}
      action={<Link className="btn" href={adminCollectionPath(collectionSlug)}>{ui.t('list.emptyClear')}</Link>}
    />
  ) : (
    <EmptyState
      art={emptyArt}
      title={ui.t('list.emptyTitle', { things })}
      hint={canCreate ? ui.t(collectionSlug === 'products' ? 'list.emptyHintImport' : 'list.emptyHint') : undefined}
      action={canCreate ? <Link className="btn btn--primary" href={`${adminCollectionPath(collectionSlug)}/create`}>{ui.t('list.emptyAction')}</Link> : undefined}
    />
  )

  return (
    <div className="list-view">
      <AreaHeader
        slug={collectionSlug}
        stat={headerStat}
        actions={
          <>
            {canCreate && collectionSlug === 'pages' && <AddSeveralPages canPublish={Boolean(context.isAdmin || context.can('pages', 'publish'))} />}
            {collectionSlug === 'forms' && context.permissions.collections?.forms?.create && (
              <NewFormButton label={ui.t('formEl.newForm')} title={ui.t('formEl.newForm')} editorBase={adminHref('/visual-editor/collection/forms/', await getAdminRoot())} />
            )}
            {collectionSlug === 'users' && membersOn && context.isAdmin && <MemberImportDialog />}
            {/* The media gallery adds files with its Upload files button and drop zone, so a second "Create new" there would be the same job twice. */}
            {canCreate && !(collectionSlug === 'media' && activeTab.view === 'gallery') && (
              <Link className="btn btn--primary" href={`${adminCollectionPath(collectionSlug)}/create`}>
                Create new
              </Link>
            )}
          </>
        }
      >
        <h1>{label}</h1>
      </AreaHeader>

      {tabBar}

      {recordLinks.length > 1 && (
        <nav className="lst-tablist" aria-label={ui.t('nav.sub.orders')}>
          {recordLinks.map((link) => (
            <Link key={link.slug} className={`lst-tab${link.slug === collectionSlug ? ' lst-tab--active' : ''}`} href={link.href} aria-current={link.slug === collectionSlug ? 'page' : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
      )}

      {/* Collection-specific panels declared as admin.components.beforeList (registry paths), e.g. site-templates Starters. */}
      {(Array.isArray(collection.admin?.components?.beforeList) ? (collection.admin.components.beforeList as string[]) : []).map((path) => {
        const Panel = resolveComponent(path)
        return Panel ? <Panel key={path} /> : null
      })}

      <div
        aria-labelledby={activeSection ? sectionTabId(activeSection.key) : undefined}
        className="lst-panel"
        id={activeSection ? SECTION_PANEL_ID : undefined}
        role={activeSection ? 'tabpanel' : undefined}
      >
      <ListToolbar
        collectionSlug={collectionSlug}
        csvHref={`/api/admin-list-csv?${csvQueryFromSearchParams(searchParams, collectionSlug)}`}
        state={effectiveState}
        columns={allColumns}
        visibleNames={visibleNames}
        limit={effectiveState.limit}
        hasSavedPrefs={!!(savedPrefs.cols || savedPrefs.sort || savedPrefs.limit)}
        totalDocs={result.totalDocs || 0}
        view={activeTab.view}
      />

      {/* Active filters as chips */}
      {effectiveState.filters.length > 0 && (
        <div className="list-active-filters">
          {effectiveState.filters.map((filter, idx) => {
            const colDef = allColumns.find((c) => c.name === filter.field)
            return (
              <div key={idx} className="list-filter-chip">
                <span>
                  {colDef?.label || filter.field} {filter.op} {filter.value}
                </span>
                <a
                  href={`${adminCollectionPath(collectionSlug)}?${serializeListState(effectiveState, {
                    filters: effectiveState.filters.filter((_, i) => i !== idx),
                  })}`}
                  className="list-filter-chip-remove"
                  aria-label={ui.t('list.removeFilter')}
                >
                  ×
                </a>
              </div>
            )
          })}
        </div>
      )}

      {/* View tabs */}
      {viewTabs.length > 1 && (
        <div className="list-tabs">
          {viewTabs.map((tab) => (
            <a
              key={tab.view}
              href={`?view=${tab.view}&page=1`}
              className={`list-tab ${activeTab.view === tab.view ? 'list-tab--active' : ''}`}
            >
              {tab.label}
            </a>
          ))}
        </div>
      )}

      {collectionSlug === 'users' && activeTab.view === 'list' && (
        <nav aria-label="Account status" className="es-trash-links">
          <a aria-current={!bannedView ? 'true' : undefined} href={adminCollectionPath(collectionSlug)}>
            All
          </a>
          <a aria-current={bannedView ? 'true' : undefined} href={`${adminCollectionPath(collectionSlug)}?status=banned`}>
            Banned
          </a>
        </nav>
      )}

      {collectionSlug === 'orders' && activeTab.view === 'list' && (
        <nav aria-label="Order filter" className="es-trash-links">
          <a aria-current={!pickupView && !problemView && !delayedView ? 'true' : undefined} href={adminCollectionPath(collectionSlug)}>
            All
          </a>
          <a aria-current={pickupView ? 'true' : undefined} href={`${adminCollectionPath(collectionSlug)}?status=ready-pickup`}>
            Ready for pickup
          </a>
          <a aria-current={problemView ? 'true' : undefined} href={`${adminCollectionPath(collectionSlug)}?status=delivery-problem`}>
            Delivery problem
          </a>
          <a aria-current={delayedView ? 'true' : undefined} href={`${adminCollectionPath(collectionSlug)}?status=delayed`}>
            Delayed
          </a>
        </nav>
      )}

      {/* Trash (pages, posts, events) */}
      {hasTrash && activeTab.view === 'list' && (
        <nav aria-label={ui.t('aria.trash')} className="es-trash-links">
          <a aria-current={!trashView ? 'true' : undefined} href={`${adminCollectionPath(collectionSlug)}`}>
            All
          </a>
          <a aria-current={trashView ? 'true' : undefined} href={`${adminCollectionPath(collectionSlug)}?trash=1`}>
            Trash ({trashCount})
          </a>
        </nav>
      )}

      {/* List view (or other tab view) */}
      {activeTab.view === 'list' && (
        <>
          {showUserBulk && <UsersBulkBar tiers={membersOn ? bulkTiers : undefined} />}
          {showBulk && bulkCollection && bulkPerms && (
            <BulkActionsBar
              canChangeAuthor={actionRefusal('changeAuthor', bulkPerms) === null}
              canDelete={bulkPerms.delete}
              canPublish={bulkPerms.publish}
              canUpdate={bulkPerms.update}
              collection={bulkCollection}
              noun={bulkCollection.slice(0, -1)}
              trashView={trashView}
            />
          )}
          {result.docs.length === 0 ? (
            emptyList
          ) : (
            <div className="list-table-wrapper">
              <table className="list-table">
                <thead>
                  <tr>
                    {showBulk && (
                      <th className="list-th es-check" scope="col">
                        <input aria-label={ui.t('list.selectAllPage')} data-bulk-all type="checkbox" />
                      </th>
                    )}
                    {visibleColumns.map((column) => (
                      <th key={column.name} className="list-th">
                        <a
                          href={`?${new URLSearchParams({
                            ...Object.fromEntries(
                              Object.entries(effectiveState).filter(([k]) => k !== 'sort' && k !== 'page').map(([k, v]) => [k, String(v)] as [string, string])
                            ),
                            sort: effectiveState.sort === column.name
                              ? `-${column.name}`
                              : effectiveState.sort === `-${column.name}`
                                ? ''
                                : column.name,
                            page: '1',
                            ...trashQs,
                          })}`}
                          className="list-sort-link"
                        >
                          {adminLabel('field', column.name, column.label, ui)}
                        </a>
                      </th>
                    ))}
                    {showMembershipColumn && (
                      <th key="membership" className="list-th">
                        Membership
                      </th>
                    )}
                    {formUsage && (
                      <th key="used-on" className="list-th">
                        {ui.t('formUsage.colPages')}
                      </th>
                    )}
                    {showActionsCell && (
                      <th key="actions" className="list-th">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {result.docs.map((doc) => (
                    <tr key={doc.id} className="list-row">
                      {showBulk && (
                        <td className="list-td es-check">
                          <input
                            aria-label={ui.t('list.selectRow', { title: String((doc as Record<string, unknown>)[useAsTitle ?? 'title'] ?? `#${doc.id}`) })}
                            data-bulk-label={String((doc as Record<string, unknown>)[useAsTitle ?? 'title'] ?? `#${doc.id}`)}
                            data-bulk-row
                            type="checkbox"
                            value={String(doc.id)}
                          />
                        </td>
                      )}
                      {visibleColumns.map((column, index) => {
                        const cell = (doc as Record<string, unknown>)[column.name]
                        const columnField = findColumnField(collection.fields, column.name)
                        const cellOverride = (columnField as { admin?: { components?: { Cell?: string } } } | undefined)?.admin?.components?.Cell
                        const formatter = resolveCellFormatter(cellOverride)
                        let text = formatCellValue(cell, doc, columnField, formatter)

                        // For pages list title column with depth > 0, show breadcrumb
                        if (collectionSlug === 'pages' && column.name === 'title' && index === 0) {
                          const docDepth = (doc as { depth?: number } | null)?.depth
                          if (docDepth && docDepth > 0) {
                            const breadcrumb = breadcrumbTitle(
                              {
                                id: (doc as { id: number | string }).id,
                                title: (doc as { title?: string }).title,
                                parent: (doc as { parent?: number | string | null }).parent,
                              },
                              parentsByPageId,
                            )
                            text = breadcrumb || text
                          }
                        }

                        if (column.name === 'seoSnippets') {
                          const found = crawlByDoc.get(Number((doc as { id?: unknown }).id))
                          return (
                            <td key={column.name} className="list-td">
                              {found ? (
                                <span className="list-seo">
                                  {found.snippets.map((id) => <span key={id} className="list-seo__chip">{SNIPPET_BY_ID[id]?.label ?? id}</span>)}
                                  <span className={`list-seo__issues${found.issues > 0 ? ' list-seo__issues--warn' : ''}`}>{found.issues === 0 ? 'No issues' : `${found.issues} ${found.issues === 1 ? 'issue' : 'issues'}`}</span>
                                </span>
                              ) : '-'}
                            </td>
                          )
                        }

                        if (column.name === 'pagespeedScore') {
                          return (
                            <td key={column.name} className="list-td">
                              <PageSpeedBadge score={cell} testedAt={(doc as Record<string, unknown>).pagespeedAt} />
                            </td>
                          )
                        }

                        // Handle thumbnail column specially
                        if (column.name === 'thumbnail' && column.type === 'thumbnail') {
                          const thumbUrl = doc.url
                          if (typeof thumbUrl === 'string' && String(doc.mimeType ?? '').startsWith('image/')) {
                            return (
                              <td key={column.name} className="list-td">
                                <img
                                  src={thumbUrl}
                                  alt=""
                                  loading="lazy"
                                  style={{ height: '50px', width: '50px', objectFit: 'cover', borderRadius: 'var(--style-radius-m, 8px)' }}
                                />
                              </td>
                            )
                          }
                          return <td key={column.name} className="list-td" />
                        }

                        return (
                          <td key={column.name} className="list-td">
                            {index === 0 ? (
                              <>
                                <Link href={`${adminCollectionPath(collectionSlug)}/${doc.id}`} className="list-link">
                                  {text || `#${doc.id}`}
                                </Link>
                                {formUsage?.duplicateTitles.has(String((doc as { title?: unknown }).title ?? '').trim().toLowerCase()) && (
                                  <span className="list-dup-name"> {ui.t('formUsage.duplicateName')}</span>
                                )}
                              </>
                            ) : (
                              text
                            )}
                          </td>
                        )
                      })}
                      {showMembershipColumn && <td className="list-td">{membershipByUser.get(String(doc.id)) ?? '-'}</td>}
                      {formUsage && (
                        <td key="used-on" className="list-td">
                          <FormUsageCell pages={formUsage.byId.get(String(doc.id)) ?? []} strings={{ none: ui.t('formUsage.none'), view: ui.t('formUsage.view') }} />
                        </td>
                      )}
                      {showActionsCell && (
                        <td key="actions" className="list-td">
                          <ListRowActions
                            collectionSlug={collectionSlug}
                            doc={doc as Record<string, unknown>}
                            hasDrafts={hasDrafts}
                            canDuplicate={showRowActions && canCreate}
                            canUpdate={showRowActions && canUpdate}
                            signInAs={signInAsMaxMinutes !== null ? { maxMinutes: signInAsMaxMinutes, admin: { id: (context.user as { id?: unknown } | null)?.id } } : undefined}
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="list-pagination">
              {hasPrevPage && (
                <a
                  href={`?${new URLSearchParams({
                    ...Object.fromEntries(
                      Object.entries(effectiveState).filter(([k]) => k !== 'page').map(([k, v]) => [k, String(v)] as [string, string])
                    ),
                    page: String(effectiveState.page - 1),
                    ...trashQs,
                  })}`}
                  className="list-pagination-btn"
                >
                  {ui.t('list.previous')}
                </a>
              )}
              <span className="list-pagination-info">
                {ui.t('list.pageOf', { page: effectiveState.page, total: totalPages })}
              </span>
              {hasNextPage && (
                <a
                  href={`?${new URLSearchParams({
                    ...Object.fromEntries(
                      Object.entries(effectiveState).filter(([k]) => k !== 'page').map(([k, v]) => [k, String(v)] as [string, string])
                    ),
                    page: String(effectiveState.page + 1),
                    ...trashQs,
                  })}`}
                  className="list-pagination-btn"
                >
                  {ui.t('list.next')}
                </a>
              )}
              <span className="list-pagination-total">
                {ui.t('list.total', { total: result.totalDocs })}
              </span>
            </div>
          )}
        </>
      )}

      {/* Gallery view for media */}
      {activeTab.view === 'gallery' && (
        <MediaGalleryView
          collectionConfig={{ slug: collectionSlug }}
          data={{ docs: result.docs, totalDocs: result.totalDocs, page: effectiveState.page, totalPages, hasPrevPage: effectiveState.page > 1, hasNextPage }}
          hasCreatePermission={canCreate}
          newDocumentURL={`${adminCollectionPath(collectionSlug)}/create`}
          engine={context.engine}
          searchParams={{ ...searchParams, view: 'gallery' }}
          embedded={true}
        />
      )}

      {/* Calendar view for events */}
      {activeTab.view === 'calendar' && collectionSlug !== 'events' && <ContentCalendar collections={[collectionSlug]} />}
      {activeTab.view === 'calendar' && collectionSlug === 'events' && (
        <EventsCalendarView
          collectionConfig={{ slug: collectionSlug }}
          data={{ docs: result.docs, totalDocs: result.totalDocs, page: effectiveState.page }}
          hasCreatePermission={canCreate}
          newDocumentURL={`${adminCollectionPath(collectionSlug)}/create`}
          engine={context.engine}
          searchParams={{ ...searchParams, view: 'calendar' }}
          user={context.user}
          embedded={true}
        />
      )}

      {/* Tree view for pages */}
      {activeTab.view === 'tree' && (
        <PagesTreeView
          engine={context.engine}
          user={context.user}
          hasCreatePermission={canCreate}
          newDocumentURL={`${adminCollectionPath(collectionSlug)}/create`}
          searchParams={searchParams}
        />
      )}
      </div>
    </div>
  )
}

export default ListView
