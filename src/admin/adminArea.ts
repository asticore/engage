import { collectionRoute } from '@/admin/adminPaths'
import { NAV_STRUCTURE } from '@/components/admin/nav/navStructure'
import { isUnderAdminRoot, DEFAULT_ADMIN_PATH } from '@/features/security/adminPath'

/**
 * The colour area an admin page belongs to. Each area has its own colour in
 * `src/app/(engage)/palette.css`, switched by a `data-area` attribute. Pure module: safe on the server and the client.
 */
export type AdminArea = 'home' | 'create' | 'shop' | 'people' | 'grow' | 'automate' | 'system'

/** Admin paths per area, relative to the admin root. The longest match wins; anything not listed is `system`. */
const AREA_PATHS: Record<Exclude<AdminArea, 'system'>, readonly string[]> = {
  home: ['taskboard', 'my-tasks'],
  create: [
    'content', 'courses', 'templates', 'visual-editor', 'media-tags', 'media-search', 'asset-manager',
    'content-calendar', 'review-queue', 'site-planner', 'bulk-create', 'import-content', 'categories',
  ],
  shop: [
    'shop', 'shop-reports', 'shop-settings', 'outbound-clicks', 'store-credit', 'price-tiers', 'pricing-preview',
    'product-feeds', 'product-templates', 'purchase-limits', 'display-currencies', 'wholesale', 'quotes', 'bookings',
  ],
  people: ['users', 'comments', 'livechat', 'chatbot', 'past-due-members'],
  grow: [
    'seo', 'seo-audit', 'google-dashboard', 'google-connection', 'monetize', 'affiliates', 'ab-test-results',
    'tracking-connections', 'email-builder', 'email-designer', 'email-templates', 'email-suppressions', 'email-testing',
    'content/ab-tests', 'content/tracking-events', 'content/redirects', 'content/ad-units', 'content/ad-placements',
    'settings/marketing',
  ],
  automate: [
    'automations', 'notifications', 'webhooks', 'scheduled-tasks', 'client-reports', 'security/approval-flows',
    'settings/automations',
  ],
}

const AREA_BY_PATH: ReadonlyMap<string, AdminArea> = new Map(
  (Object.keys(AREA_PATHS) as Array<keyof typeof AREA_PATHS>).flatMap((area) =>
    AREA_PATHS[area].map((path) => [path, area] as const),
  ),
)

/** The area of a path below the admin root: `/shop/orders`, `/seo`. An empty path is Home. */
function areaForRoute(route: string): AdminArea {
  const segments = route.split('/').filter(Boolean)
  if (segments.length === 0) return 'home'
  return AREA_BY_PATH.get(segments.slice(0, 2).join('/')) ?? AREA_BY_PATH.get(segments[0]!) ?? 'system'
}

/** The area of an admin URL. Works with a custom admin address as well as the default `/admin`. */
export function areaForPath(pathname: string, root: string = DEFAULT_ADMIN_PATH): AdminArea {
  const base = [root, DEFAULT_ADMIN_PATH].find((candidate) => isUnderAdminRoot(pathname, candidate))
  return base === undefined ? 'system' : areaForRoute(pathname.slice(base.length))
}

const VIEW_ROUTES: ReadonlyMap<string, string> = new Map(
  NAV_STRUCTURE.flatMap((group) =>
    group.entities.filter((entity) => entity.type === 'view' && entity.href).map((entity) => [entity.slug, entity.href!] as const),
  ),
)

/** The area of a sidebar entry, by its slug: `areaForSlug('orders')` is `shop`. */
export function areaForSlug(slug: string): AdminArea {
  return areaForRoute(VIEW_ROUTES.get(slug) ?? collectionRoute(slug))
}
