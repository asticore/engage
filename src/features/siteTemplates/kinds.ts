/**
 * The site template kinds and how the Templates dashboard groups them. Kept free of server imports so client
 * components and unit tests can use it; the collection (src/collections/SiteTemplates.ts) re-exports these.
 */
export const SITE_TEMPLATE_KINDS = [
  'header',
  'footer',
  'single-post',
  'single-product',
  'single-event',
  'archive-blog',
  'archive-shop',
  'not-found',
  'maintenance',
  'coming-soon',
  'search-results',
  'archive-category',
  'archive-tag',
  'archive-author',
  'archive-event',
  'account',
  'account-auth',
  'cart',
  'checkout',
  'wishlist',
  'loop',
  'sidebar-left',
  'sidebar-right',
] as const

export type SiteTemplateKind = (typeof SITE_TEMPLATE_KINDS)[number]

export const KIND_LABELS: Record<SiteTemplateKind, string> = {
  header: 'Header',
  footer: 'Footer',
  'single-post': 'Single post',
  'single-product': 'Single product',
  'single-event': 'Single event',
  'archive-blog': 'Blog archive',
  'archive-shop': 'Shop archive',
  'not-found': '404 page',
  maintenance: 'Maintenance screen',
  'coming-soon': 'Coming soon screen',
  'search-results': 'Search results',
  'archive-category': 'Category archive',
  'archive-tag': 'Tag archive',
  'archive-author': 'Author archive',
  'archive-event': 'Events archive',
  account: 'Member account screens',
  'account-auth': 'Sign-in and register screens',
  cart: 'Cart page',
  checkout: 'Checkout page',
  wishlist: 'Saved for later page',
  loop: 'Loop item',
  'sidebar-left': 'Left sidebar',
  'sidebar-right': 'Right sidebar',
}

/** Tabs of the Templates dashboard, Elementor Theme Builder style. Every kind belongs to exactly one tab. */
export const TEMPLATE_TYPE_TABS: ReadonlyArray<{ id: string; label: string; kinds: readonly SiteTemplateKind[] }> = [
  { id: 'header', label: 'Header', kinds: ['header'] },
  { id: 'footer', label: 'Footer', kinds: ['footer'] },
  { id: 'single', label: 'Single', kinds: ['single-post', 'single-product', 'single-event'] },
  { id: 'archive', label: 'Archive', kinds: ['archive-blog', 'archive-shop', 'archive-category', 'archive-tag', 'archive-author', 'archive-event'] },
  { id: 'account', label: 'Member portal', kinds: ['account', 'account-auth'] },
  { id: 'shop-screens', label: 'Cart and checkout', kinds: ['cart', 'checkout', 'wishlist'] },
  { id: 'search', label: 'Search', kinds: ['search-results'] },
  { id: 'not-found', label: '404', kinds: ['not-found'] },
  { id: 'screens', label: 'Maintenance and coming soon', kinds: ['maintenance', 'coming-soon'] },
  { id: 'loop', label: 'Loop item', kinds: ['loop'] },
  { id: 'sidebar', label: 'Sidebars', kinds: ['sidebar-left', 'sidebar-right'] },
]

/**
 * Kinds drawn beside the page (not required): the site has no sidebar unless a template of the kind applies,
 * so a missing one is not a coverage gap. Loop item templates are drawn by a Loop grid. The maintenance and coming soon screens use the built-in screen until a template exists.
 */
export const OPTIONAL_KINDS: readonly SiteTemplateKind[] = ['archive-event', 'account', 'account-auth', 'cart', 'checkout', 'wishlist', 'loop', 'sidebar-left', 'sidebar-right', 'maintenance', 'coming-soon']

/**
 * The site feature (Settings, Features) a kind belongs to. With the feature switched off the Templates screen does not
 * suggest the kind; with it on, the kinds in SUGGEST_WHEN_ON are suggested even though they are optional.
 */
export const KIND_FEATURE: Partial<Record<SiteTemplateKind, string>> = {
  'single-post': 'blog',
  'archive-blog': 'blog',
  'archive-category': 'blog',
  'archive-tag': 'blog',
  'archive-author': 'blog',
  'single-product': 'ecommerce',
  'archive-shop': 'ecommerce',
  cart: 'ecommerce',
  checkout: 'ecommerce',
  wishlist: 'ecommerce',
  'single-event': 'events',
  'archive-event': 'events',
  account: 'accounts',
  'account-auth': 'accounts',
}

/** Optional kinds that are suggested once their feature is switched on. */
export const SUGGEST_WHEN_ON: readonly SiteTemplateKind[] = ['archive-event', 'account', 'account-auth', 'cart', 'checkout']

/**
 * Where a kind can be previewed on the public site, or null when there is no public page for it.
 * Single kinds have none: the visual builder's "Preview as" shows them with a sample item.
 */
export const PUBLIC_PREVIEW_PATH: Partial<Record<SiteTemplateKind, string>> = {
  header: '/',
  footer: '/',
  'archive-blog': '/blog',
  'archive-shop': '/shop',
  'search-results': '/search',
  'archive-event': '/events',
  'account-auth': '/account/sign-in',
  cart: '/cart',
  checkout: '/checkout',
  'not-found': '/template-preview-not-found',
  'sidebar-left': '/',
  'sidebar-right': '/',
}
