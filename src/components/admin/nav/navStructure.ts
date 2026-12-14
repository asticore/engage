/**
 * The admin sidebar's group structure.
 *
 * The CMS engine's default nav groups entities by each collection/global's own
 * `admin.group`, which means plugin-provided collections (products, orders,
 * carts...) land in whatever group the plugin chose, and anything without a
 * group falls into generic "Collections"/"Globals" buckets. Declaring the
 * structure here instead gives one obvious place to see and change the whole
 * sidebar, and lets us group plugin collections alongside our own.
 *
 * Order matters: groups render top-to-bottom in this order, and entities
 * render in the order listed within each group. Anything not listed here
 * still shows up, under the trailing "Other" group, so a newly added
 * collection is never silently hidden from the sidebar.
 */

export type NavEntityRef = {
  slug: string
  /**
   * 'collections' links to /admin/<group>/<slug>, the group being the lower-case
   * name of the entry's group here (see `@/admin/adminPaths`), 'globals' to
   * /admin/globals/<slug>, and 'view' to a custom screen at /admin/<href> -
   * the translations table and the database tool are screens rather than
   * documents, so they have no collection to hang off.
   */
  type: 'collections' | 'globals' | 'view'
  /**
   * Collections only: keep the collection in its group (so its URLs stay /admin/<group>/<slug>) but do not list it
   * in the sidebar, because a Templates view links to it instead.
   */
  hidden?: boolean
  /** Required for type 'view': the path under /admin. */
  href?: string
  /** Type 'view' only: the screen is listed only while this feature is switched on (a key of FEATURES in `@/features/registry`). */
  feature?: string
  /** Required for type 'view': there is no config entity to read a label from. */
  label?: string
}

export type NavGroupDef = {
  label: string
  entities: NavEntityRef[]
}

export const NAV_STRUCTURE: NavGroupDef[] = [
  {
    label: 'Content',
    entities: [
      { slug: 'pages', type: 'collections' },
      { slug: 'posts', type: 'collections' },
      { slug: 'faqs', type: 'collections' },
      { slug: 'events', type: 'collections' },
      { slug: 'templates', type: 'view', href: '/templates', label: 'Templates' },
      { slug: 'page-templates', type: 'collections', hidden: true },
      { slug: 'site-templates', type: 'collections', hidden: true },
      { slug: 'reusable-sections', type: 'collections', hidden: true },
      { slug: 'forms', type: 'collections' },
      { slug: 'ab-tests', type: 'collections' },
      { slug: 'tracking-events', type: 'collections' },
      { slug: 'field-groups', type: 'collections' },
      { slug: 'data-views', type: 'collections' },
      { slug: 'review-queue', type: 'view', href: '/review-queue', label: 'Review queue' },
      { slug: 'content-calendar', type: 'view', href: '/content-calendar', label: 'Content calendar' },
      { slug: 'translations', type: 'view', href: '/translations', label: 'Translations' },
      { slug: 'media', type: 'collections' },
    ],
  },
  {
    label: 'Shop',
    entities: [
      { slug: 'products', type: 'collections' },
      { slug: 'product-attributes', type: 'collections' },
      { slug: 'product-tags', type: 'collections' },
      { slug: 'product-brands', type: 'collections' },
      { slug: 'shipping-classes', type: 'collections' },
      { slug: 'product-reviews', type: 'collections' },
      { slug: 'stock-subscriptions', type: 'collections' },
      { slug: 'product-subscriptions', type: 'collections' },
      { slug: 'gift-cards', type: 'collections' },
      { slug: 'store-credits', type: 'collections' },
      { slug: 'store-credit', type: 'view', href: '/store-credit', label: 'Add or deduct credit' },
      { slug: 'shop-reports', type: 'view', href: '/shop-reports', label: 'Shop reports' },
      { slug: 'outbound-clicks', type: 'view', href: '/outbound-clicks', label: 'Outbound clicks' },
      { slug: 'credit-ledger', type: 'collections' },
      { slug: 'shipping-manifests', type: 'collections' },
      { slug: 'orders', type: 'collections' },
      { slug: 'order-refunds', type: 'collections' },
      { slug: 'coupons', type: 'collections' },
      { slug: 'shipping-zones', type: 'collections' },
      { slug: 'tax-rates', type: 'collections' },
      { slug: 'transactions', type: 'collections' },
      { slug: 'carts', type: 'collections' },
      { slug: 'addresses', type: 'collections' },
    ],
  },
  {
    label: 'Members',
    entities: [
      { slug: 'membership-tiers', type: 'collections' },
      { slug: 'memberships', type: 'collections' },
      { slug: 'member-bulk', type: 'view', href: '/member-bulk', label: 'Bulk members' },
    ],
  },
  {
    label: 'Courses',
    entities: [
      { slug: 'courses', type: 'collections' },
      { slug: 'lessons', type: 'collections' },
      { slug: 'enrolments', type: 'collections' },
      { slug: 'lesson-progress', type: 'collections' },
    ],
  },
  {
    label: 'Ads',
    entities: [
      { slug: 'ads-overview', type: 'view', href: '/ads-overview', label: 'Overview' },
      { slug: 'ad-units', type: 'collections' },
      { slug: 'ad-placements', type: 'collections' },
      { slug: 'ads-report', type: 'view', href: '/ads-report', label: 'Report' },
      { slug: 'ad-settings', type: 'globals' },
    ],
  },
  {
    label: 'SEO',
    entities: [
      { slug: 'seo-audit', type: 'view', href: '/seo-audit', label: 'SEO audit' },
      { slug: 'google-dashboard', type: 'view', href: '/google-dashboard', label: 'Google dashboard' },
      { slug: 'seo-settings', type: 'globals' },
      { slug: 'redirects', type: 'collections' },
    ],
  },
  {
    label: 'Tools',
    entities: [
      { slug: 'bookings', type: 'view', href: '/bookings', label: 'Bookings', feature: 'bookings' },
      { slug: 'quotes', type: 'view', href: '/quotes', label: 'Quotes and requests', feature: 'quotes' },
      { slug: 'purchase-limits', type: 'view', href: '/purchase-limits', label: 'Purchase limits', feature: 'limits' },
      { slug: 'affiliates', type: 'view', href: '/affiliates', label: 'Affiliates', feature: 'affiliates' },
      { slug: 'comments', type: 'view', href: '/comments', label: 'Comments', feature: 'comments' },
      { slug: 'livechat', type: 'view', href: '/livechat', label: 'Live chat', feature: 'livechat' },
      { slug: 'chatbot', type: 'view', href: '/chatbot', label: 'Chatbot', feature: 'chatbot' },
      { slug: 'demos', type: 'view', href: '/demos', label: 'Agency demos', feature: 'demos' },
      { slug: 'client-reports', type: 'view', href: '/client-reports', label: 'Client reports', feature: 'clientreports' },
      { slug: 'franchising', type: 'view', href: '/franchising', label: 'Franchising', feature: 'franchising' },
      { slug: 'site-planner', type: 'view', href: '/site-planner', label: 'Site planner', feature: 'siteplanner' },
      { slug: 'media-tags', type: 'view', href: '/media-tags', label: 'Media tags', feature: 'mediatags' },
      { slug: 'asset-manager', type: 'view', href: '/asset-manager', label: 'Asset manager', feature: 'dam' },
      { slug: 'media-search', type: 'view', href: '/media-search', label: 'Media search', feature: 'mediatags' },
      { slug: 'taskboard', type: 'view', href: '/taskboard', label: 'Taskboard', feature: 'taskboard' },
      { slug: 'my-tasks', type: 'view', href: '/my-tasks', label: 'My tasks', feature: 'taskboard' },
    ],
  },
  {
    label: 'Settings',
    entities: [
      { slug: 'all-settings', type: 'view', href: '/settings', label: 'All settings' },
      { slug: 'settings-site', type: 'view', href: '/settings/site', label: 'Site' },
      { slug: 'settings-design', type: 'view', href: '/settings/design', label: 'Design' },
      { slug: 'settings-content-commerce', type: 'view', href: '/settings/content-commerce', label: 'Content and commerce' },
      { slug: 'settings-marketing', type: 'view', href: '/settings/marketing', label: 'Marketing and messages' },
      { slug: 'settings-security', type: 'view', href: '/settings/security', label: 'Security and access' },
      { slug: 'settings-system', type: 'view', href: '/settings/system', label: 'System' },
      { slug: 'theme-styles', type: 'view', href: '/theme-styles', label: 'Theming' },
      { slug: 'roles', type: 'view', href: '/roles', label: 'Roles' },
      { slug: 'interface-languages', type: 'view', href: '/interface-languages', label: 'Interface languages' },
    ],
  },
]

/**
 * Entities that should not appear in the nav, including the fallback "Other" group.
 *
 * The RSVP and form-submission lists are reached through the RSVPs and
 * Submissions tabs at the top of the Events and Forms list pages (and the
 * results tab on each item's edit page), and the Roles screen has its own nav entry
 * (type 'view', /roles), so the collections behind them must stay out of the
 * "Other" group. Their routes still work for deep links.
 */
export const HIDDEN_FROM_NAV = new Set<string>([
  'page-templates',
  'site-templates',
  'reusable-sections',
  'event-rsvps',
  'form-submissions',
  'roles',
  'backups',
  'review-events',
  'header',
  'footer',
  'site-settings',
  'site-details',
  'language-settings',
  'domain-settings',
  'seo-settings',
  'blog-settings',
  'faq-settings',
  'form-settings',
  'media-settings',
  'shop-settings',
  'shop-extra-settings',
  'site-pages',
  'payment-settings',
  'shipping-settings',
  'member-settings',
  'email-settings',
  'email-templates',
  'email-schedule',
  'google-connection',
  'speed-settings',
  'security-settings',
  'backup-settings',
  'database',
  'audit-log',
  'email-log',
  'error-log',
  'users',
  'integrations',
])

/** Group that catches any collection/global not named in NAV_STRUCTURE. */
export const FALLBACK_GROUP_LABEL = 'Other'
