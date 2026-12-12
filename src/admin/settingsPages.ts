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

export interface SettingsPage {
  /** Unique key for this page, used in route and registry */
  key: string
  /** URL path (e.g., /settings/site) */
  path: string
  /** Page title */
  title: string
  /** Short description */
  description: string
  /** Sections to render (globals and/or links) */
  sections: (GlobalSection | LinkSection)[]
  /** Extra card shown above the sections (a named card rendered by the settings client). */
  topCard?: 'pagespeed-worst' | 'tracking-tags'
}

/**
 * Picks the tab to show for a URL hash (with or without the leading '#').
 * Returns the hash's slug when it names one of `slugs`, otherwise the first slug
 * (or '' when there are none). Pure, so it can be unit tested.
 */
export function resolveActiveTab(hash: string, slugs: readonly string[]): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  let candidate = raw
  try {
    candidate = decodeURIComponent(raw)
  } catch {
    // Malformed escape sequence: fall back to the raw value.
  }
  if (candidate && slugs.includes(candidate)) return candidate
  return slugs[0] ?? ''
}

export const SETTINGS_PAGES: SettingsPage[] = [
  {
    key: 'site',
    path: '/settings/site',
    title: 'General',
    description: 'Site name, logo, colors, fonts and basic brand settings.',
    sections: [
      { kind: 'global', slug: 'site-settings' },
      { kind: 'global', slug: 'site-pages' },
      { kind: 'global', slug: 'site-details' },
      { kind: 'global', slug: 'integrations' },
      { kind: 'link', label: 'Cookie consent', href: '/cookie-consent', description: 'Banner text, colours, preview and consent log', type: 'view' },
      { kind: 'link', label: 'Site updates', href: '/settings/site?engage-update=1', description: 'Open the update window to connect GitHub (one time) and update this site with one click.', type: 'view' },
      { kind: 'link', label: 'Google connection', href: '/google-connection', description: 'Connect Google Analytics, Search Console, Tag Manager and AdSense with your own Google Cloud client.', type: 'view' },
      { kind: 'link', label: 'Tracking connections', href: '/tracking-connections', description: 'Sign in with Facebook or TikTok to pick your pixel, so the ID fills in here without typing it.', type: 'view' },
      { kind: 'link', label: 'Maps and weather', href: '/maps-weather', description: 'Choose the map provider (OpenStreetMap by default) and the weather provider (Open-Meteo by default), add keys, and test. Admin only.', type: 'view' },
      { kind: 'link', label: 'Theming', href: '/theme-styles', description: 'Colours, text, buttons, tables, forms, layout and presets, set once for the whole site.', type: 'view' },
      { kind: 'global', slug: 'language-settings' },
      { kind: 'link', label: 'Translations', href: '/translations', description: 'Manage every translation in one table.', type: 'view' },
    ],
  },
  {
    key: 'domains',
    path: '/settings/domains',
    title: 'Domains',
    description: 'Regional domains (for example example.com and example.com.au), the language of each, and the primary domain.',
    sections: [{ kind: 'global', slug: 'domain-settings' }],
  },
  {
    key: 'marketing-seo',
    path: '/settings/marketing-seo',
    title: 'Marketing and SEO',
    description: 'Search engine optimization and redirects.',
    sections: [
      { kind: 'global', slug: 'seo-settings' },
      { kind: 'link', label: 'Redirects', href: collectionRoute('redirects'), description: 'Create and manage URL redirects.', type: 'collection' },
    ],
  },
  {
    key: 'tracking',
    path: '/settings/tracking',
    title: 'Tracking',
    topCard: 'tracking-tags',
    description: 'Connect ad and analytics platforms, and choose which actions send events. A tag loads only after the visitor accepts its cookie category.',
    sections: [
      { kind: 'link', label: 'Tracking connections', href: '/tracking-connections', description: 'Sign in with Google, Facebook or TikTok and pick your Analytics property, Tag Manager container or pixel. The IDs fill in on Integrations.', type: 'view' },
      { kind: 'link', label: 'Google Analytics', href: 'https://analytics.google.com/', description: 'Open Google Analytics in a new tab to see your reports.', type: 'external' },
      { kind: 'global', slug: 'integrations' },
      { kind: 'link', label: 'Tracking events', href: collectionRoute('tracking-events'), description: 'Clicks, form submits, page views, scroll depth and time on page that send events to your platforms.', type: 'collection' },
    ],
  },
  {
    key: 'content',
    path: '/settings/content',
    title: 'Content',
    description: 'Blog, FAQ, forms and media library settings.',
    sections: [
      { kind: 'global', slug: 'blog-settings' },
      { kind: 'global', slug: 'faq-settings' },
      { kind: 'global', slug: 'form-settings' },
      { kind: 'global', slug: 'media-settings' },
      { kind: 'link', label: 'Design locks', href: '/design-locks', description: 'Lock fonts, colours, spacing and other settings in the visual builder and emails so editors cannot change them.', type: 'view' },
      { kind: 'link', label: 'Options pages', href: '/options', description: 'Site-wide field values, such as contact details and opening hours.', type: 'view' },
    ],
  },
  {
    key: 'commerce',
    path: '/settings/commerce',
    title: 'Commerce',
    description: 'Shop, payments and membership settings.',
    sections: [
      { kind: 'link', label: 'Shop settings', href: '/shop-settings', description: 'Units, payments, shipping, invoices, gift cards, checkout and emails', type: 'view' },
      { kind: 'link', label: 'Categories', href: '/categories', description: 'Nested categories for the shop and the blog: add, move and reorder.', type: 'view' },
      { kind: 'link', label: 'Display currencies', href: '/display-currencies', description: 'Show prices in other currencies. Shoppers always pay in the shop currency.', type: 'view' },
      { kind: 'link', label: 'Wholesale', href: '/wholesale', description: 'Approve wholesale applications and tag customers. Wholesale mode, hidden prices and the minimum order are in Shop switches.', type: 'view' },
      { kind: 'link', label: 'Price tiers', href: '/price-tiers', description: 'Wholesale prices and quantity breaks. Shoppers always pay in the shop currency.', type: 'view' },
      { kind: 'link', label: 'Product feeds', href: '/product-feeds', description: 'Feeds for Google, Meta, Pinterest and others, each with its own address, currency and price tier.', type: 'view' },
      { kind: 'link', label: 'Pricing preview', href: '/pricing-preview', description: 'See what a customer would pay for a cart, with the tiers and pricing rules that apply.', type: 'view' },
      { kind: 'global', slug: 'shop-settings' },
      { kind: 'global', slug: 'payment-settings' },
      { kind: 'global', slug: 'shipping-settings' },
      { kind: 'global', slug: 'member-settings' },
    ],
  },
  {
    key: 'communication',
    path: '/settings/communication',
    title: 'Communication',
    description: 'Email provider and notification settings.',
    sections: [
      {
        kind: 'link',
        label: 'Email and text connections',
        href: '/settings/site#integrations',
        description: 'Email and text providers are connected on the Integrations page. Keys are never shown here.',
        type: 'view',
      },
      { kind: 'global', slug: 'email-settings' },
      {
        kind: 'link',
        label: 'Email design',
        href: '/email-designer',
        description: 'Lay out the look of emails: logo, colours, buttons and content blocks.',
        type: 'view',
      },
      { kind: 'global', slug: 'email-brand' },
      { kind: 'global', slug: 'email-templates' },
      { kind: 'global', slug: 'email-schedule' },
      {
        kind: 'link',
        label: 'Abandoned cart emails',
        href: '/shop-settings',
        description: 'Sent to shoppers who leave items in their cart. Their delays are set under Shop settings > Emails.',
        type: 'view',
      },
      { kind: 'link', label: 'Notifications', href: '/notifications', description: 'Send an email or push when an order is paid, a form is sent, a booking is made and more.', type: 'view' },
      {
        kind: 'link',
        label: 'Email testing',
        href: '/email-testing',
        description: 'Check the email connection, send test copies of each email and check the sending domain.',
        type: 'view',
      },
      {
        kind: 'link',
        label: 'Suppression list',
        href: '/email-suppressions',
        description: 'Addresses that get no bulk or reminder email. Search the list and remove an address.',
        type: 'view',
      },
      { kind: 'link', label: 'Email log', href: collectionRoute('email-log'), description: 'Every email the site has sent, with a resend button.', type: 'collection' },
    ],
  },
  {
    key: 'speed',
    path: '/settings/speed',
    title: 'Speed',
    description: 'Caching and performance optimization settings.',
    topCard: 'pagespeed-worst',
    sections: [
      { kind: 'global', slug: 'speed-settings' },
      { kind: 'link', label: 'Cache tools', href: '/cache-tools', description: 'Clear saved page copies now, and switch Cloudflare development mode on or off.', type: 'view' },
      { kind: 'link', label: 'Custom elements', href: '/custom-elements', description: 'Build your own elements from HTML, CSS and JavaScript. They run in an isolated frame, on published pages only. Admin only.', type: 'view' },
      { kind: 'link', label: 'Product templates', href: '/product-templates', description: 'Give one product, category or tag its own page layout and CSS. The first matching template wins. Admin only.', type: 'view' },
      { kind: 'link', label: 'Front-end files', href: '/frontend-files', description: 'Add Bootstrap, Tailwind, Font Awesome or any other stylesheet or script by its web address, for the public site and customer portal. Shine and Spark load from their releases. Admin only.', type: 'view' },
    ],
  },
  {
    key: 'security',
    path: '/settings/security',
    title: 'Security',
    description: 'Password policies, 2FA and security options.',
    sections: [
      { kind: 'global', slug: 'security-settings' },
      { kind: 'link', label: 'Authentication overview', href: '/authentication', description: 'Every sign-in method in one list: password, magic link, email code, passkeys, two-step and each social provider, with its status and where to change it.', type: 'view' },
      { kind: 'link', label: 'Two-step sign-in', href: '/security/two-factor', description: 'Set up an authenticator app and backup codes for your own account.', type: 'view' },
      { kind: 'link', label: 'Signed-in devices', href: '/security/sessions', description: 'See where your account is signed in, sign out a device, or sign out an account you manage.', type: 'view' },
      { kind: 'link', label: 'Passkeys', href: '/security/passkeys', description: 'Register a passkey on your own account, and see whether the site allows passkeys for admins.', type: 'view' },
      { kind: 'link', label: 'API builder', href: '/api-builder', description: 'Build custom endpoints on the site API: pick a collection and fields, set filters, limits and which keys may call them, try them, and download the developer guide.', type: 'view' },
      { kind: 'link', label: 'External embeds', href: '/external-embeds', description: 'Forms shown on other websites: turn embedding on, choose the websites allowed, and copy the snippet. Submissions stay in Forms.', type: 'view' },
      { kind: 'link', label: 'Webhooks', href: '/webhooks', description: 'Send signed webhooks to other systems when content, orders, forms or accounts change. Test them, see every delivery, and replay failed ones.', type: 'view' },
      { kind: 'link', label: 'Privacy requests', href: '/privacy', description: 'Customer requests to delete their data, with 30-day deadlines. Approve or reject them, and erase the data. Order totals are kept for tax records.', type: 'view' },
      { kind: 'link', label: 'Rate limit rules', href: '/security/rate-rules', description: 'Limit requests per address to one path, such as a form or API route. Admin only.', type: 'view' },
      { kind: 'link', label: 'Sign-up by email domain', href: '/security/domain-signup', description: 'People whose confirmed email is on a listed domain get a set role without an invite. Never the admin role. Admin only.', type: 'view' },
      { kind: 'link', label: 'IP lists', href: '/security/ip-lists', description: 'Block an address or range, or allow one that must always get in. Admin only.', type: 'view' },
      { kind: 'link', label: 'Content-Security-Policy builder', href: '/security/csp', description: 'Pick which sites may load scripts, styles, fonts, images and frames. Test in report-only mode, see violations and allow a host with one click. Admin only.', type: 'view' },
      { kind: 'link', label: 'Banned accounts', href: '/security/bans', description: 'Stop an account from signing in, with an internal reason and an optional end date. Signs the person out at once. Admin only.', type: 'view' },
      { kind: 'link', label: 'API keys', href: '/security/api-keys', description: 'Create and revoke keys for scripts that call the site API. Admins see and revoke every key.', type: 'view' },
      { kind: 'link', label: 'Sign in as customer', href: '/security/impersonation', description: 'Admins: open a customer account for a short time, with a reason. Every start and stop is recorded in the history here.', type: 'view' },
      { kind: 'link', label: 'Organizations', href: '/security/organizations', description: 'Admins: every customer organization with its member count, and delete one. Switch the feature on above.', type: 'view' },
      { kind: 'link', label: 'Password groups', href: '/security/password-groups', description: 'Shared passwords that protect many pages, posts, products and events. Create, rotate or delete a group and see which content uses it.', type: 'view' },
      { kind: 'link', label: 'Activity log', href: '/security/activity', description: 'Admins: what people do (sign-ins, edits, publishes, setting changes, exports), filterable by person, event, collection and date, with a CSV download and a clear that keeps its own record.', type: 'view' },
      { kind: 'link', label: 'Security audit', href: '/security/audit', description: 'Admins: every sign-in, failed attempt, lockout and account security change, newest first, filterable by event or account.', type: 'view' },
      { kind: 'link', label: 'More sign-in providers', href: '/security/sign-in-providers', description: 'Admins: set up X, LinkedIn, TikTok, Slack, a free-form OpenID Connect provider and Google One Tap. Google, GitHub, Apple, Facebook, Microsoft and Discord are set up above in Social login.', type: 'view' },
      { kind: 'link', label: 'Connected accounts', href: '/security/social', description: 'Connect or disconnect Google, GitHub and other sign-in providers on your own account. Provider setup is above in Security > Social login.', type: 'view' },
    ],
  },
  {
    key: 'data-system',
    path: '/settings/data-system',
    title: 'Data and System',
    description: 'Backups, database management and audit log.',
    sections: [
      { kind: 'global', slug: 'backup-settings' },
      { kind: 'link', label: 'Database', href: '/database', description: 'Per-feature table usage and cleanup.', type: 'view' },
      { kind: 'link', label: 'Legacy blocks', href: '/legacy-blocks', description: 'Count the first-generation blocks still on pages and convert them to editable sections, with a backup and undo.', type: 'view' },
      { kind: 'link', label: 'Bookings', href: '/bookings', description: 'Appointment booking pages with opening hours and a link for customers to cancel. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Quotes and requests', href: '/quotes', description: 'Quote, offer and item requests, with priced quotes customers accept from an emailed link. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Purchase limits', href: '/purchase-limits', description: 'Per-person limits on limited products and tickets, a wait between orders and a report of refused attempts. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Affiliates', href: '/affiliates', description: 'Partners with their own referral link and code, and the visits they bring. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Comments', href: '/comments', description: 'Moderate reader comments on blog posts, and set how they are approved. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Single sign-on', href: '/sso', description: 'Let an organisation sign in with its own OpenID Connect provider, with verified email domains and an option to require it. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'AI agent access', href: '/agent-access', description: 'Scoped, capped, revocable tokens for connected AI tools, with a log of everything they do. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Live chat', href: '/livechat', description: 'Staff inbox: reply to visitors in real time, canned replies, notes, offline messages and opening hours. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Chatbot', href: '/chatbot', description: 'The site chat assistant: name, tone, topics, hand-off, the conversation log and spend. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Agency demos', href: '/demos', description: 'Save the site as a demo copy, reset it by hand or on a schedule, make view-only demo accounts and download a package to import on a client site. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Client reports', href: '/client-reports', description: 'Private read-only report links for clients, CSV downloads and weekly or monthly report emails. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Franchising', href: '/franchising', description: 'Franchises on their own domain, with shared page templates rolled out as locked pages. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Site planner', href: '/site-planner', description: 'Describe a site, get a page tree with a brief for each page, then create draft pages. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Media tags', href: '/media-tags', description: 'Parent and child tags with colours for media files, with CSV import and export. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Asset manager', href: '/asset-manager', description: 'Collections, custom details, licence and expiry, and rules for media files. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Media search', href: '/media-search', description: 'Find files by words, type, folder, tag, size, date and shape. With the Asset manager on you can also filter by collection, status, licence and custom details, and save searches and smart collections.', type: 'view' },
      { kind: 'link', label: 'Bulk members', href: '/member-bulk', description: 'Filter and sort memberships, move many to a tier or status at once, or upload a CSV of members with a plan shown first. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Past due members', href: '/past-due-members', description: 'Members whose renewal payment failed, with retry now and end now. Retry days and grace period are in Members settings. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'Taskboard', href: '/taskboard', description: 'Kanban boards where tasks are given to admin and staff users. Switch the feature on in Site Settings.', type: 'view' },
      { kind: 'link', label: 'My tasks', href: '/my-tasks', description: 'Open tasks given to you on every taskboard you can open.', type: 'view' },
      { kind: 'link', label: 'Unused tables', href: '/unused-tables', description: 'Super admin: tables of sections that are switched off, with row counts and size. Export, then delete one at a time.', type: 'view' },
      { kind: 'link', label: 'Reference sources', href: '/references', description: 'Shine and Spark: pinned versions and whether a newer one exists.', type: 'view' },
      { kind: 'link', label: 'Site health', href: '/site-health', description: 'Storage, scheduled job health, versions and warnings.', type: 'view' },
      { kind: 'link', label: 'Scheduled tasks', href: '/scheduled-tasks', description: 'Every timed job, its last result and what is waiting to go live.', type: 'view' },
      { kind: 'link', label: 'Users', href: collectionRoute('users'), description: 'Manage admin user accounts.', type: 'collection' },
      { kind: 'link', label: 'Audit log', href: collectionRoute('audit-log'), description: 'View a record of all admin changes.', type: 'collection' },
      { kind: 'link', label: 'Error log', href: collectionRoute('error-log'), description: 'Errors the site ran into, with repeats counted once.', type: 'collection' },
      { kind: 'link', label: 'Roles', href: '/roles', description: 'Manage role permissions with a matrix grid.', type: 'view' },
      { kind: 'link', label: 'Export and import', href: '/settings-transfer', description: 'Export settings, content and users, or import them from another site.', type: 'view' },
      { kind: 'link', label: 'Find and replace', href: '/find-replace', description: 'Change a word or phrase across pages, posts, products and events. Preview first.', type: 'view' },
      { kind: 'link', label: 'Bulk create', href: '/bulk-create', description: 'Make many draft pages, posts or products at once from a list of titles or a CSV, with a plan, clash check and undo.', type: 'view' },
      { kind: 'link', label: 'Import pages and posts', href: '/import-content', description: 'Bring content in from a WordPress export or a CSV file. Imported items are saved as drafts.', type: 'view' },
    ],
  },
]
