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
  /** A small sub-heading shown above the first item of a run (Shop: Orders, Catalogue...). A key of `nav.sub.*` in the UI strings. */
  section?: NavSectionKey
}

/** Sub-headings inside a sidebar group. */
export type NavSectionKey = 'nav.sub.orders' | 'nav.sub.catalogue' | 'nav.sub.promotions' | 'nav.sub.shipping' | 'nav.sub.reports' | 'nav.sub.media' | 'nav.sub.sales' | 'nav.sub.conversations' | 'nav.sub.agency' | 'nav.sub.work'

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
      // One Monetize screen with a tab for the overview, units, placements and report. The two collections stay in
      // this group (hidden) for their URLs and edit pages. Ads settings live in Settings > Content and commerce.
      { slug: 'monetize', type: 'view', href: '/monetize', label: 'Monetize' },
      { slug: 'ad-units', type: 'collections', hidden: true },
      { slug: 'ad-placements', type: 'collections', hidden: true },
      // One SEO screen with tabs for the audit, Google numbers, redirects and not-found pages. SEO settings are on
      // Settings > Marketing and messages > SEO. The redirects collection stays here (hidden) for its edit pages.
      { slug: 'seo', type: 'view', href: '/seo', label: 'SEO' },
      { slug: 'redirects', type: 'collections', hidden: true },
      { slug: 'media', type: 'collections', section: 'nav.sub.media' },
      { slug: 'media-tags', type: 'view', href: '/media-tags', label: 'Media tags', feature: 'mediatags', section: 'nav.sub.media' },
      { slug: 'asset-manager', type: 'view', href: '/asset-manager', label: 'Asset manager', feature: 'dam', section: 'nav.sub.media' },
      { slug: 'media-search', type: 'view', href: '/media-search', label: 'Media search', feature: 'mediatags', section: 'nav.sub.media' },
    ],
  },
  {
    label: 'Shop',
    entities: [
      // Orders and money in
      { slug: 'orders', type: 'collections', section: 'nav.sub.orders' },
      { slug: 'order-refunds', type: 'collections', section: 'nav.sub.orders' },
      // Records behind an order: hidden here, linked above the Orders list (ORDER_RECORD_LISTS in ListView).
      { slug: 'transactions', type: 'collections', hidden: true },
      { slug: 'carts', type: 'collections', hidden: true },
      { slug: 'addresses', type: 'collections', hidden: true },
      { slug: 'shipping-manifests', type: 'collections', section: 'nav.sub.orders' },
      // What is for sale
      { slug: 'products', type: 'collections', section: 'nav.sub.catalogue' },
      { slug: 'product-attributes', type: 'collections', section: 'nav.sub.catalogue' },
      { slug: 'product-tags', type: 'collections', section: 'nav.sub.catalogue' },
      { slug: 'product-brands', type: 'collections', section: 'nav.sub.catalogue' },
      { slug: 'product-reviews', type: 'collections', section: 'nav.sub.catalogue' },
      { slug: 'stock-subscriptions', type: 'collections', section: 'nav.sub.catalogue' },
      { slug: 'product-subscriptions', type: 'collections', section: 'nav.sub.catalogue' },
      // Discounts, gift cards and store credit
      { slug: 'coupons', type: 'collections', section: 'nav.sub.promotions' },
      { slug: 'gift-cards', type: 'collections', section: 'nav.sub.promotions' },
      { slug: 'store-credits', type: 'collections', section: 'nav.sub.promotions' },
      { slug: 'store-credit', type: 'view', href: '/store-credit', label: 'Add or deduct credit', section: 'nav.sub.promotions' },
      { slug: 'credit-ledger', type: 'collections', section: 'nav.sub.promotions' },
      // Delivery and tax
      { slug: 'shipping-zones', type: 'collections', section: 'nav.sub.shipping' },
      { slug: 'shipping-classes', type: 'collections', section: 'nav.sub.shipping' },
      { slug: 'tax-rates', type: 'collections', section: 'nav.sub.shipping' },
      // Reports
      { slug: 'shop-reports', type: 'view', href: '/shop-reports', label: 'Shop reports', section: 'nav.sub.reports' },
      { slug: 'outbound-clicks', type: 'view', href: '/outbound-clicks', label: 'Outbound clicks', section: 'nav.sub.reports' },
    ],
  },
  {
    label: 'Users',
    entities: [
      // One Users screen: everyone with an account (admins included). Membership tiers are a tab on it, the bulk
      // add is a popup and the bulk change a dropdown on it, and a user's memberships and lesson progress show on
      // that user's own page. The two membership collections stay in this group for their URLs and edit pages.
      { slug: 'users', type: 'collections' },
      { slug: 'membership-tiers', type: 'collections', hidden: true },
      { slug: 'memberships', type: 'collections', hidden: true },
    ],
  },
  {
    label: 'Courses',
    entities: [
      { slug: 'courses', type: 'collections' },
      { slug: 'lessons', type: 'collections' },
      { slug: 'enrolments', type: 'collections' },
      // Shown on each user's page (Users) instead of as a list of its own.
      { slug: 'lesson-progress', type: 'collections', hidden: true },
    ],
  },
  {
    label: 'Tools',
    entities: [
      { slug: 'bookings', type: 'view', href: '/bookings', label: 'Bookings', feature: 'bookings', section: 'nav.sub.sales' },
      { slug: 'quotes', type: 'view', href: '/quotes', label: 'Quotes and requests', feature: 'quotes', section: 'nav.sub.sales' },
      { slug: 'purchase-limits', type: 'view', href: '/purchase-limits', label: 'Purchase limits', feature: 'limits', section: 'nav.sub.sales' },
      { slug: 'affiliates', type: 'view', href: '/affiliates', label: 'Affiliates', feature: 'affiliates', section: 'nav.sub.sales' },
      { slug: 'comments', type: 'view', href: '/comments', label: 'Comments', feature: 'comments', section: 'nav.sub.conversations' },
      { slug: 'livechat', type: 'view', href: '/livechat', label: 'Live chat', feature: 'livechat', section: 'nav.sub.conversations' },
      { slug: 'chatbot', type: 'view', href: '/chatbot', label: 'Chatbot', feature: 'chatbot', section: 'nav.sub.conversations' },
      { slug: 'demos', type: 'view', href: '/demos', label: 'Agency demos', feature: 'demos', section: 'nav.sub.agency' },
      { slug: 'client-reports', type: 'view', href: '/client-reports', label: 'Client reports', feature: 'clientreports', section: 'nav.sub.agency' },
      { slug: 'franchising', type: 'view', href: '/franchising', label: 'Franchising', feature: 'franchising', section: 'nav.sub.agency' },
      { slug: 'site-planner', type: 'view', href: '/site-planner', label: 'Site planner', feature: 'siteplanner', section: 'nav.sub.work' },
      { slug: 'taskboard', type: 'view', href: '/taskboard', label: 'Taskboard', feature: 'taskboard', section: 'nav.sub.work' },
      { slug: 'my-tasks', type: 'view', href: '/my-tasks', label: 'My tasks', feature: 'taskboard', section: 'nav.sub.work' },
    ],
  },
  {
    label: 'Settings',
    entities: [
      { slug: 'settings-site', type: 'view', href: '/settings/site', label: 'Site' },
      { slug: 'settings-design', type: 'view', href: '/settings/design', label: 'Design' },
      { slug: 'settings-content-commerce', type: 'view', href: '/settings/content-commerce', label: 'Content and commerce' },
      { slug: 'settings-marketing', type: 'view', href: '/settings/marketing', label: 'Marketing and messages' },
      { slug: 'settings-security', type: 'view', href: '/settings/security', label: 'Security and access' },
      { slug: 'settings-automations', type: 'view', href: '/settings/automations', label: 'Automations' },
      { slug: 'settings-system', type: 'view', href: '/settings/system', label: 'System' },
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
  'integrations',
  // Reached from Settings tabs (Marketing > Email designer, System > Integrations, Design > Theming, Marketing > Tracking).
  'email-brand',
  'template-libraries',
  'theming',
  'tracking-connections',
])

/** Group that catches any collection/global not named in NAV_STRUCTURE. */
export const FALLBACK_GROUP_LABEL = 'Other'
