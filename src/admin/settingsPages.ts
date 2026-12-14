import { collectionRoute } from '@/admin/adminPaths'
/**
 * Settings pages configuration for the refactored admin settings.
 *
 * Each page shows one or more global settings forms and optional link cards.
 * SETTINGS_PAGES is the single source of truth for /admin/settings/* structure.
 */

export interface SettingsSection {
  kind: 'global' | 'link'
}

export interface GlobalSection extends SettingsSection {
  kind: 'global'
  slug: string
}

export interface LinkSection extends SettingsSection {
  kind: 'link'
  label: string
  href: string
  description: string
  /** `external` opens an https address in a new tab (href must start with https://). */
  type: 'view' | 'collection' | 'external'
}

export type SettingsItem = GlobalSection | LinkSection

/** One tab of a settings page: a few related sections (global forms and link cards). */
export interface SettingsTab {
  /** Unique within the page. Used in the URL hash (`#tab` or `#tab/section`). */
  key: string
  label: string
  /** One plain-English line shown under the tab bar. */
  description: string
  sections: SettingsItem[]
  /** Extra card shown above the sections (a named card rendered by the settings client). */
  topCard?: 'pagespeed-worst' | 'tracking-tags'
}

export interface SettingsPage {
  /** Unique key for this page, used in route and registry */
  key: string
  /** URL path (e.g., /settings/site) */
  path: string
  /** Page title */
  title: string
  /** Short description */
  description: string
  /** Tabs across the top of the page, each with its own sections. */
  tabs: SettingsTab[]
}

/** Every section of a page, across all its tabs, in order. */
export function pageSections(page: SettingsPage): SettingsItem[] {
  return page.tabs.flatMap((tab) => tab.sections)
}

/** Picks the first slug when the hash is empty or unknown. See `parseSettingsHash` for the full hash form. */
export function resolveActiveTab(hash: string, slugs: readonly string[]): string {
  return parseSettingsHash(hash, slugs).tab
}

/**
 * Reads a settings URL hash: `#tab` or `#tab/section`. An unknown tab falls back to the first tab (or ''),
 * and `section` is '' when none is named. Malformed percent-escapes fall back to the raw text. Pure.
 */
export function parseSettingsHash(hash: string, tabKeys: readonly string[]): { tab: string; section: string } {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  let decoded = raw
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    // Malformed escape sequence: fall back to the raw value.
  }
  const [tab = '', section = ''] = decoded.split('/', 2)
  if (tab && tabKeys.includes(tab)) return { tab, section }
  return { tab: tabKeys[0] ?? '', section: '' }
}

/** Every link card, by label. Tabs below pick from here so a card is described once. */
const LINKS: Record<string, LinkSection> = {
  "Cookie consent": { kind: 'link', label: 'Cookie consent', href: '/cookie-consent', description: 'Banner text, colours, preview and consent log', type: 'view' },
  "Site updates": { kind: 'link', label: 'Site updates', href: '/settings/system?engage-update=1#health', description: 'Open the update window to connect GitHub (one time) and update this site with one click.', type: 'view' },
  "Google connection": { kind: 'link', label: 'Google connection', href: '/google-connection', description: 'Connect Google Analytics, Search Console, Tag Manager and AdSense with your own Google Cloud client.', type: 'view' },
  "Tracking connections": { kind: 'link', label: 'Tracking connections', href: '/tracking-connections', description: 'Sign in with Facebook or TikTok to pick your pixel, so the ID fills in here without typing it.', type: 'view' },
  "Maps and weather": { kind: 'link', label: 'Maps and weather', href: '/maps-weather', description: 'Choose the map provider (OpenStreetMap by default) and the weather provider (Open-Meteo by default), add keys, and test. Admin only.', type: 'view' },
  "Theming": { kind: 'link', label: 'Theming', href: '/theme-styles', description: 'Colours, text, buttons, tables, forms, layout and presets, set once for the whole site.', type: 'view' },
  "Translations": { kind: 'link', label: 'Translations', href: '/translations', description: 'Manage every translation in one table.', type: 'view' },
  "Redirects": { kind: 'link', label: 'Redirects', href: collectionRoute('redirects'), description: 'Create and manage URL redirects.', type: 'collection' },
  "Google Analytics": { kind: 'link', label: 'Google Analytics', href: 'https://analytics.google.com/', description: 'Open Google Analytics in a new tab to see your reports.', type: 'external' },
  "Tracking events": { kind: 'link', label: 'Tracking events', href: collectionRoute('tracking-events'), description: 'Clicks, form submits, page views, scroll depth and time on page that send events to your platforms.', type: 'collection' },
  "Design locks": { kind: 'link', label: 'Design locks', href: '/design-locks', description: 'Lock fonts, colours, spacing and other settings in the visual builder and emails so editors cannot change them.', type: 'view' },
  "Options pages": { kind: 'link', label: 'Options pages', href: '/options', description: 'Site-wide field values, such as contact details and opening hours.', type: 'view' },
  "Shop settings": { kind: 'link', label: 'Shop settings', href: '/shop-settings', description: 'Units, payments, shipping, invoices, gift cards, checkout and emails', type: 'view' },
  "Categories": { kind: 'link', label: 'Categories', href: '/categories', description: 'Nested categories for the shop and the blog: add, move and reorder.', type: 'view' },
  "Display currencies": { kind: 'link', label: 'Display currencies', href: '/display-currencies', description: 'Show prices in other currencies. Shoppers always pay in the shop currency.', type: 'view' },
  "Wholesale": { kind: 'link', label: 'Wholesale', href: '/wholesale', description: 'Approve wholesale applications and tag customers. Wholesale mode, hidden prices and the minimum order are in Shop switches.', type: 'view' },
  "Price tiers": { kind: 'link', label: 'Price tiers', href: '/price-tiers', description: 'Wholesale prices and quantity breaks. Shoppers always pay in the shop currency.', type: 'view' },
  "Product feeds": { kind: 'link', label: 'Product feeds', href: '/product-feeds', description: 'Feeds for Google, Meta, Pinterest and others, each with its own address, currency and price tier.', type: 'view' },
  "Pricing preview": { kind: 'link', label: 'Pricing preview', href: '/pricing-preview', description: 'See what a customer would pay for a cart, with the tiers and pricing rules that apply.', type: 'view' },
  "Email and text connections": { kind: 'link', label: 'Email and text connections', href: '/settings/marketing#tracking/integrations', description: 'Email and text providers are connected on the Integrations page. Keys are never shown here.', type: 'view', },
  "Email design": { kind: 'link', label: 'Email design', href: '/email-designer', description: 'Lay out the look of emails: logo, colours, buttons and content blocks.', type: 'view', },
  "Abandoned cart emails": { kind: 'link', label: 'Abandoned cart emails', href: '/shop-settings', description: 'Sent to shoppers who leave items in their cart. Their delays are set under Shop settings > Emails.', type: 'view', },
  "Notifications": { kind: 'link', label: 'Notifications', href: '/notifications', description: 'Send an email or push when an order is paid, a form is sent, a booking is made and more.', type: 'view' },
  "Email testing": { kind: 'link', label: 'Email testing', href: '/email-testing', description: 'Check the email connection, send test copies of each email and check the sending domain.', type: 'view', },
  "Suppression list": { kind: 'link', label: 'Suppression list', href: '/email-suppressions', description: 'Addresses that get no bulk or reminder email. Search the list and remove an address.', type: 'view', },
  "Email log": { kind: 'link', label: 'Email log', href: collectionRoute('email-log'), description: 'Every email the site has sent, with a resend button.', type: 'collection' },
  "Cache tools": { kind: 'link', label: 'Cache tools', href: '/cache-tools', description: 'Clear saved page copies now, and switch Cloudflare development mode on or off.', type: 'view' },
  "Custom elements": { kind: 'link', label: 'Custom elements', href: '/custom-elements', description: 'Build your own elements from HTML, CSS and JavaScript. They run in an isolated frame, on published pages only. Admin only.', type: 'view' },
  "Product templates": { kind: 'link', label: 'Product templates', href: '/product-templates', description: 'Give one product, category or tag its own page layout and CSS. The first matching template wins. Admin only.', type: 'view' },
  "Front-end files": { kind: 'link', label: 'Front-end files', href: '/frontend-files', description: 'Add Bootstrap, Tailwind, Font Awesome or any other stylesheet or script by its web address, for the public site and customer portal. Shine and Spark load from their releases. Admin only.', type: 'view' },
  "Authentication overview": { kind: 'link', label: 'Authentication overview', href: '/authentication', description: 'Every sign-in method in one list: password, magic link, email code, passkeys, two-step and each social provider, with its status and where to change it.', type: 'view' },
  "Two-step sign-in": { kind: 'link', label: 'Two-step sign-in', href: '/security/two-factor', description: 'Set up an authenticator app and backup codes for your own account.', type: 'view' },
  "Signed-in devices": { kind: 'link', label: 'Signed-in devices', href: '/security/sessions', description: 'See where your account is signed in, sign out a device, or sign out an account you manage.', type: 'view' },
  "Passkeys": { kind: 'link', label: 'Passkeys', href: '/security/passkeys', description: 'Register a passkey on your own account, and see whether the site allows passkeys for admins.', type: 'view' },
  "API builder": { kind: 'link', label: 'API builder', href: '/api-builder', description: 'Build custom endpoints on the site API: pick a collection and fields, set filters, limits and which keys may call them, try them, and download the developer guide.', type: 'view' },
  "External embeds": { kind: 'link', label: 'External embeds', href: '/external-embeds', description: 'Forms shown on other websites: turn embedding on, choose the websites allowed, and copy the snippet. Submissions stay in Forms.', type: 'view' },
  "Webhooks": { kind: 'link', label: 'Webhooks', href: '/webhooks', description: 'Send signed webhooks to other systems when content, orders, forms or accounts change. Test them, see every delivery, and replay failed ones.', type: 'view' },
  "Privacy requests": { kind: 'link', label: 'Privacy requests', href: '/privacy', description: 'Customer requests to delete their data, with 30-day deadlines. Approve or reject them, and erase the data. Order totals are kept for tax records.', type: 'view' },
  "Rate limit rules": { kind: 'link', label: 'Rate limit rules', href: '/security/rate-rules', description: 'Limit requests per address to one path, such as a form or API route. Admin only.', type: 'view' },
  "Sign-up by email domain": { kind: 'link', label: 'Sign-up by email domain', href: '/security/domain-signup', description: 'People whose confirmed email is on a listed domain get a set role without an invite. Never the admin role. Admin only.', type: 'view' },
  "IP lists": { kind: 'link', label: 'IP lists', href: '/security/ip-lists', description: 'Block an address or range, or allow one that must always get in. Admin only.', type: 'view' },
  "Content-Security-Policy builder": { kind: 'link', label: 'Content-Security-Policy builder', href: '/security/csp', description: 'Pick which sites may load scripts, styles, fonts, images and frames. Test in report-only mode, see violations and allow a host with one click. Admin only.', type: 'view' },
  "Banned accounts": { kind: 'link', label: 'Banned accounts', href: '/security/bans', description: 'Stop an account from signing in, with an internal reason and an optional end date. Signs the person out at once. Admin only.', type: 'view' },
  "API keys": { kind: 'link', label: 'API keys', href: '/security/api-keys', description: 'Create and revoke keys for scripts that call the site API. Admins see and revoke every key.', type: 'view' },
  "Sign in as customer": { kind: 'link', label: 'Sign in as customer', href: '/security/impersonation', description: 'Admins: open a customer account for a short time, with a reason. Every start and stop is recorded in the history here.', type: 'view' },
  "Organizations": { kind: 'link', label: 'Organizations', href: '/security/organizations', description: 'Admins: every customer organization with its member count, and delete one. Switch the feature on above.', type: 'view' },
  "Password groups": { kind: 'link', label: 'Password groups', href: '/security/password-groups', description: 'Shared passwords that protect many pages, posts, products and events. Create, rotate or delete a group and see which content uses it.', type: 'view' },
  "Activity log": { kind: 'link', label: 'Activity log', href: '/security/activity', description: 'Admins: what people do (sign-ins, edits, publishes, setting changes, exports), filterable by person, event, collection and date, with a CSV download and a clear that keeps its own record.', type: 'view' },
  "Security audit": { kind: 'link', label: 'Security audit', href: '/security/audit', description: 'Admins: every sign-in, failed attempt, lockout and account security change, newest first, filterable by event or account.', type: 'view' },
  "More sign-in providers": { kind: 'link', label: 'More sign-in providers', href: '/security/sign-in-providers', description: 'Admins: set up X, LinkedIn, TikTok, Slack, a free-form OpenID Connect provider and Google One Tap. Google, GitHub, Apple, Facebook, Microsoft and Discord are set up above in Social login.', type: 'view' },
  "Connected accounts": { kind: 'link', label: 'Connected accounts', href: '/security/social', description: 'Connect or disconnect Google, GitHub and other sign-in providers on your own account. Provider setup is above in Security > Social login.', type: 'view' },
  "Database": { kind: 'link', label: 'Database', href: '/database', description: 'Per-feature table usage and cleanup.', type: 'view' },
  "Legacy blocks": { kind: 'link', label: 'Legacy blocks', href: '/legacy-blocks', description: 'Count the first-generation blocks still on pages and convert them to editable sections, with a backup and undo.', type: 'view' },
  "Bookings": { kind: 'link', label: 'Bookings', href: '/bookings', description: 'Appointment booking pages with opening hours and a link for customers to cancel. Switch the feature on in Site Settings.', type: 'view' },
  "Quotes and requests": { kind: 'link', label: 'Quotes and requests', href: '/quotes', description: 'Quote, offer and item requests, with priced quotes customers accept from an emailed link. Switch the feature on in Site Settings.', type: 'view' },
  "Purchase limits": { kind: 'link', label: 'Purchase limits', href: '/purchase-limits', description: 'Per-person limits on limited products and tickets, a wait between orders and a report of refused attempts. Switch the feature on in Site Settings.', type: 'view' },
  "Affiliates": { kind: 'link', label: 'Affiliates', href: '/affiliates', description: 'Partners with their own referral link and code, and the visits they bring. Switch the feature on in Site Settings.', type: 'view' },
  "Comments": { kind: 'link', label: 'Comments', href: '/comments', description: 'Moderate reader comments on blog posts, and set how they are approved. Switch the feature on in Site Settings.', type: 'view' },
  "Single sign-on": { kind: 'link', label: 'Single sign-on', href: '/sso', description: 'Let an organisation sign in with its own OpenID Connect provider, with verified email domains and an option to require it. Switch the feature on in Site Settings.', type: 'view' },
  "AI agent access": { kind: 'link', label: 'AI agent access', href: '/agent-access', description: 'Scoped, capped, revocable tokens for connected AI tools, with a log of everything they do. Switch the feature on in Site Settings.', type: 'view' },
  "Live chat": { kind: 'link', label: 'Live chat', href: '/livechat', description: 'Staff inbox: reply to visitors in real time, canned replies, notes, offline messages and opening hours. Switch the feature on in Site Settings.', type: 'view' },
  "Chatbot": { kind: 'link', label: 'Chatbot', href: '/chatbot', description: 'The site chat assistant: name, tone, topics, hand-off, the conversation log and spend. Switch the feature on in Site Settings.', type: 'view' },
  "Agency demos": { kind: 'link', label: 'Agency demos', href: '/demos', description: 'Save the site as a demo copy, reset it by hand or on a schedule, make view-only demo accounts and download a package to import on a client site. Switch the feature on in Site Settings.', type: 'view' },
  "Client reports": { kind: 'link', label: 'Client reports', href: '/client-reports', description: 'Private read-only report links for clients, CSV downloads and weekly or monthly report emails. Switch the feature on in Site Settings.', type: 'view' },
  "Franchising": { kind: 'link', label: 'Franchising', href: '/franchising', description: 'Franchises on their own domain, with shared page templates rolled out as locked pages. Switch the feature on in Site Settings.', type: 'view' },
  "Site planner": { kind: 'link', label: 'Site planner', href: '/site-planner', description: 'Describe a site, get a page tree with a brief for each page, then create draft pages. Switch the feature on in Site Settings.', type: 'view' },
  "Media tags": { kind: 'link', label: 'Media tags', href: '/media-tags', description: 'Parent and child tags with colours for media files, with CSV import and export. Switch the feature on in Site Settings.', type: 'view' },
  "Asset manager": { kind: 'link', label: 'Asset manager', href: '/asset-manager', description: 'Collections, custom details, licence and expiry, and rules for media files. Switch the feature on in Site Settings.', type: 'view' },
  "Media search": { kind: 'link', label: 'Media search', href: '/media-search', description: 'Find files by words, type, folder, tag, size, date and shape. With the Asset manager on you can also filter by collection, status, licence and custom details, and save searches and smart collections.', type: 'view' },
  "Bulk members": { kind: 'link', label: 'Bulk members', href: '/member-bulk', description: 'Filter and sort memberships, move many to a tier or status at once, or upload a CSV of members with a plan shown first. Switch the feature on in Site Settings.', type: 'view' },
  "Past due members": { kind: 'link', label: 'Past due members', href: '/past-due-members', description: 'Members whose renewal payment failed, with retry now and end now. Retry days and grace period are in Members settings. Switch the feature on in Site Settings.', type: 'view' },
  "Taskboard": { kind: 'link', label: 'Taskboard', href: '/taskboard', description: 'Kanban boards where tasks are given to admin and staff users. Switch the feature on in Site Settings.', type: 'view' },
  "My tasks": { kind: 'link', label: 'My tasks', href: '/my-tasks', description: 'Open tasks given to you on every taskboard you can open.', type: 'view' },
  "Unused tables": { kind: 'link', label: 'Unused tables', href: '/unused-tables', description: 'Super admin: tables of sections that are switched off, with row counts and size. Export, then delete one at a time.', type: 'view' },
  "Reference sources": { kind: 'link', label: 'Reference sources', href: '/references', description: 'Shine and Spark: pinned versions and whether a newer one exists.', type: 'view' },
  "Site health": { kind: 'link', label: 'Site health', href: '/site-health', description: 'Storage, scheduled job health, versions and warnings.', type: 'view' },
  "Scheduled tasks": { kind: 'link', label: 'Scheduled tasks', href: '/scheduled-tasks', description: 'Every timed job, its last result and what is waiting to go live.', type: 'view' },
  "Users": { kind: 'link', label: 'Users', href: collectionRoute('users'), description: 'Manage admin user accounts.', type: 'collection' },
  "Audit log": { kind: 'link', label: 'Audit log', href: collectionRoute('audit-log'), description: 'View a record of all admin changes.', type: 'collection' },
  "Error log": { kind: 'link', label: 'Error log', href: collectionRoute('error-log'), description: 'Errors the site ran into, with repeats counted once.', type: 'collection' },
  "Roles": { kind: 'link', label: 'Roles', href: '/roles', description: 'Manage role permissions with a matrix grid.', type: 'view' },
  "Export and import": { kind: 'link', label: 'Export and import', href: '/settings-transfer', description: 'Export settings, content and users, or import them from another site.', type: 'view' },
  "Find and replace": { kind: 'link', label: 'Find and replace', href: '/find-replace', description: 'Change a word or phrase across pages, posts, products and events. Preview first.', type: 'view' },
  "Bulk create": { kind: 'link', label: 'Bulk create', href: '/bulk-create', description: 'Make many draft pages, posts or products at once from a list of titles or a CSV, with a plan, clash check and undo.', type: 'view' },
  "Import pages and posts": { kind: 'link', label: 'Import pages and posts', href: '/import-content', description: 'Bring content in from a WordPress export or a CSV file. Imported items are saved as drafts.', type: 'view' },
  "Interface languages": { kind: 'link', label: 'Interface languages', href: '/interface-languages', description: 'The languages the admin screens can be shown in.', type: 'view' },
  "Shop switches": { kind: 'link', label: 'Shop switches', href: '/globals/shop-extra-settings', description: 'Switches for shop features such as pre-orders and subscriptions.', type: 'view' },
  "Ads settings": { kind: 'link', label: 'Ads settings', href: '/globals/ad-settings', description: 'Google AdSense, ad placements and the consent that ads wait for.', type: 'view' },
}

const g = (slug: string): GlobalSection => ({ kind: 'global', slug })
const l = (label: string): LinkSection => {
  const link = LINKS[label]
  if (!link) throw new Error(`Unknown settings link: ${label}`)
  return link
}

export const SETTINGS_PAGES: SettingsPage[] = [
  {
    key: 'site',
    path: '/settings/site',
    title: "Site",
    description: "Name, logo, pages, domains, languages and the details that describe the site.",
    tabs: [
      {
        key: 'identity',
        label: "Identity",
        description: "Site name, logo, favicon, business details and maps.",
        sections: [g('site-settings'), g('site-details'), l("Maps and weather")],
      },
      {
        key: 'pages-urls',
        label: "Pages and URLs",
        description: "Special pages, regional domains and redirects.",
        sections: [g('site-pages'), g('domain-settings'), l("Redirects")],
      },
      {
        key: 'languages',
        label: "Languages",
        description: "Site languages, the admin interface languages and translations.",
        sections: [g('language-settings'), l("Interface languages"), l("Translations")],
      },
    ],
  },
  {
    key: 'design',
    path: '/settings/design',
    title: "Design",
    description: "Theme, email look, cookie banner and design locks.",
    tabs: [
      {
        key: 'theme',
        label: "Theme",
        description: "Colours, text, buttons, tables, forms and layout for the whole site.",
        sections: [l("Theming")],
      },
      {
        key: 'email-look',
        label: "Email look",
        description: "Logo, colours, buttons and blocks used in emails.",
        sections: [l("Email design"), g('email-brand')],
      },
      {
        key: 'cookie-banner',
        label: "Cookie banner",
        description: "Banner text, colours, preview and consent log.",
        sections: [l("Cookie consent")],
      },
      {
        key: 'design-locks',
        label: "Design locks",
        description: "Stop editors changing fonts, colours and spacing.",
        sections: [l("Design locks")],
      },
    ],
  },
  {
    key: 'content-commerce',
    path: '/settings/content-commerce',
    title: "Content and commerce",
    description: "Blog, FAQ, forms, media, shop, payments, shipping, pricing and members.",
    tabs: [
      {
        key: 'content',
        label: "Content",
        description: "Blog, FAQ, forms and media library.",
        sections: [g('blog-settings'), g('faq-settings'), g('form-settings'), g('media-settings'), l("Options pages"), l("Categories")],
      },
      {
        key: 'shop',
        label: "Shop",
        description: "Units, checkout, invoices, gift cards and shop switches.",
        sections: [g('shop-settings'), l("Shop settings"), l("Shop switches")],
      },
      {
        key: 'payments',
        label: "Payments",
        description: "How customers pay.",
        sections: [g('payment-settings')],
      },
      {
        key: 'shipping',
        label: "Shipping",
        description: "Ship-from address, package sizes and carriers.",
        sections: [g('shipping-settings')],
      },
      {
        key: 'pricing',
        label: "Pricing",
        description: "Display currencies, price tiers, wholesale and product feeds.",
        sections: [l("Display currencies"), l("Price tiers"), l("Wholesale"), l("Product feeds"), l("Pricing preview")],
      },
      {
        key: 'members',
        label: "Members",
        description: "Membership options, bulk changes and failed renewals.",
        sections: [g('member-settings'), l("Bulk members"), l("Past due members")],
      },
    ],
  },
  {
    key: 'marketing',
    path: '/settings/marketing',
    title: "Marketing and messages",
    description: "SEO, tracking, ads, email and text, and delivery.",
    tabs: [
      {
        key: 'seo',
        label: "SEO",
        description: "Meta tags, schema, verification codes and SEO defaults.",
        sections: [g('seo-settings')],
      },
      {
        key: 'tracking',
        label: "Tracking",
        description: "Connect analytics and ad platforms and choose which actions send events.",
        topCard: 'tracking-tags',
        sections: [l("Tracking connections"), l("Google connection"), g('integrations'), l("Tracking events"), l("Google Analytics")],
      },
      {
        key: 'ads',
        label: "Ads",
        description: "Google AdSense and ad placements.",
        sections: [l("Ads settings")],
      },
      {
        key: 'email-text',
        label: "Email and text",
        description: "Sending settings, templates, schedule and notifications.",
        sections: [l("Email and text connections"), g('email-settings'), g('email-templates'), g('email-schedule'), l("Abandoned cart emails"), l("Notifications")],
      },
      {
        key: 'delivery',
        label: "Delivery",
        description: "Test sending, the suppression list and the email log.",
        sections: [l("Email testing"), l("Suppression list"), l("Email log")],
      },
    ],
  },
  {
    key: 'security',
    path: '/settings/security',
    title: "Security and access",
    description: "Sign-in, people and roles, protection, API access and privacy.",
    tabs: [
      {
        key: 'sign-in',
        label: "Sign-in",
        description: "Password rules and every way people can sign in.",
        sections: [g('security-settings'), l("Authentication overview"), l("More sign-in providers"), l("Single sign-on"), l("Sign-up by email domain"), l("Two-step sign-in"), l("Signed-in devices"), l("Passkeys"), l("Connected accounts")],
      },
      {
        key: 'people-roles',
        label: "People and roles",
        description: "Users, roles, organizations and bans.",
        sections: [l("Users"), l("Roles"), l("Organizations"), l("Banned accounts"), l("Sign in as customer")],
      },
      {
        key: 'protection',
        label: "Protection",
        description: "Rate limits, IP lists, content security policy and password groups.",
        sections: [l("Rate limit rules"), l("IP lists"), l("Content-Security-Policy builder"), l("Password groups")],
      },
      {
        key: 'api-integrations',
        label: "API and integrations",
        description: "API keys, custom endpoints, webhooks, embeds and AI agent access.",
        sections: [l("API keys"), l("API builder"), l("Webhooks"), l("External embeds"), l("AI agent access")],
      },
      {
        key: 'privacy-logs',
        label: "Privacy and logs",
        description: "Privacy requests and the records of what happened.",
        sections: [l("Privacy requests"), l("Activity log"), l("Security audit"), l("Audit log")],
      },
    ],
  },
  {
    key: 'system',
    path: '/settings/system',
    title: "System",
    description: "Speed, advanced tools, backups, health, and feature screens.",
    tabs: [
      {
        key: 'speed',
        label: "Speed",
        description: "Caching and performance.",
        topCard: 'pagespeed-worst',
        sections: [g('speed-settings'), l("Cache tools"), l("Front-end files")],
      },
      {
        key: 'advanced',
        label: "Advanced",
        description: "Custom elements and product templates.",
        sections: [l("Custom elements"), l("Product templates")],
      },
      {
        key: 'backups',
        label: "Backups and transfer",
        description: "Backups, and export or import of settings and content.",
        sections: [g('backup-settings'), l("Export and import")],
      },
      {
        key: 'health',
        label: "Health",
        description: "Site health, scheduled tasks, logs, database and updates.",
        sections: [l("Site health"), l("Scheduled tasks"), l("Error log"), l("Database"), l("Unused tables"), l("Reference sources"), l("Site updates")],
      },
      {
        key: 'tools',
        label: "Features and tools",
        description: "Work screens for optional features, and bulk tools.",
        sections: [l("Find and replace"), l("Bulk create"), l("Import pages and posts"), l("Legacy blocks"), l("Bookings"), l("Quotes and requests"), l("Purchase limits"), l("Affiliates"), l("Comments"), l("Live chat"), l("Chatbot"), l("Agency demos"), l("Client reports"), l("Franchising"), l("Site planner"), l("Media tags"), l("Asset manager"), l("Media search"), l("Taskboard"), l("My tasks")],
      },
    ],
  },
]

/** Old settings page paths and where they went. A visit to the old path is redirected to the new page and tab. */
export const LEGACY_SETTINGS_PATHS: Record<string, string> = {
  '/settings/domains': '/settings/site#pages-urls/domain-settings',
  '/settings/marketing-seo': '/settings/marketing#seo',
  '/settings/tracking': '/settings/marketing#tracking',
  '/settings/content': '/settings/content-commerce#content',
  '/settings/commerce': '/settings/content-commerce#shop',
  '/settings/communication': '/settings/marketing#email-text',
  '/settings/speed': '/settings/system#speed',
  '/settings/data-system': '/settings/system#health',
}

/** Where a global's form lives now: page path, tab key and section (the global's slug). Null when no page shows it. */
export function locateSettingsGlobal(slug: string): { path: string; tab: string; section: string } | null {
  for (const page of SETTINGS_PAGES) {
    for (const tab of page.tabs) {
      if (tab.sections.some((s) => s.kind === 'global' && s.slug === slug)) return { path: page.path, tab: tab.key, section: slug }
    }
  }
  return null
}
