import { collectionRoute } from '@/admin/adminPaths'
import { CARRIER_GROUPS } from '@/features/ecommerce/shipping/catalogue'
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
  /** Show only these top-level groups of the global (it is split across tabs). */
  onlyGroups?: string[]
  /** Hide these top-level groups of the global (they are shown on another tab). */
  excludeGroups?: string[]
  /** Show only these top-level fields of the global (with onlyGroups unset, ungrouped fields only). */
  /** One dropdown of on/off switches, one per group (see EditForm's switchList). */
  switchList?: boolean
  onlyFields?: string[]
  /** Within the shown groups, keep only these fields on screen. The others are hidden, not removed, so a save keeps them. */
  showWithin?: string[]
  /** Within the shown groups, hide these fields (they are edited on another tab). */
  hideWithin?: string[]
  /** The section's anchor in `#tab/section` links when one global is split into several sections on a tab. Defaults to the slug. */
  key?: string
  /** Section title and one-line description, when this part of a split global needs its own. */
  title?: string
  description?: string
  /** A heading shown above this section (and the ones after it until the heading changes). */
  heading?: string
}

export interface LinkSection extends SettingsSection {
  kind: 'link'
  label: string
  href: string
  description: string
  /** `external` opens an https address in a new tab (href must start with https://). */
  type: 'view' | 'collection' | 'external'
  /** Admin-only: the screen opens inside the tab (a card in the panel) instead of leaving the page. */
  embed?: boolean
  /** The screen sends non-admins back to the dashboard, so the card is left out for them. */
  adminOnly?: boolean
  /** With `embed`: globals on the same tab that the embedded screen already covers, so they are not shown twice. */
  replaces?: string[]
  /** With `embed`: the screen is shown directly in the tab, not folded inside a card. */
  bare?: boolean
  /** With `embed`: a heavy screen, loaded when its card is opened instead of when its tab is opened. */
  onOpen?: boolean
  /** A heading shown above this section (and the ones after it until the heading changes). */
  heading?: string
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

/** Section key of an embedded screen in a `#tab/section` link: the same text the settings page uses for its card. */
export const embedSectionKey = (label: string) => `embed-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`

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
  "Cookie consent": { kind: 'link', label: 'Cookie consent', href: '/cookie-consent', description: 'Banner text, colours, preview and consent log', type: 'view', embed: true },
  "Site updates": { kind: 'link', label: 'Site updates', href: '/settings/system?engage-update=1#health', description: 'Open the update window to connect GitHub (one time) and update this site with one click.', type: 'view' },
  "Google connection": { kind: 'link', label: 'Google connection', href: '/google-connection', description: 'Connect Google Analytics, Search Console, Tag Manager and AdSense with your own Google Cloud client.', type: 'view', embed: true, adminOnly: true },
  "Tracking connections": { kind: 'link', label: 'Tracking connections', href: '/tracking-connections', description: 'Sign in with Facebook or TikTok to pick your pixel, so the ID fills in here without typing it.', type: 'view', embed: true, adminOnly: true },
  "Maps and weather": { kind: 'link', label: 'Maps and weather', href: '/maps-weather', description: 'Choose the map provider (OpenStreetMap by default) and the weather provider (Open-Meteo by default), add keys, and test. Admin only.', type: 'view', embed: true },
  "Theming": { kind: 'link', label: 'Theming', href: '/theme-styles', description: 'Colours, text, buttons, tables, forms, layout and presets, set once for the whole site.', type: 'view', embed: true, adminOnly: true },
  "Portal look": { kind: 'link', label: 'Portal look', href: '/portal-look', description: 'Colours, fonts and corners for the customer portal only. Blank fields follow the website theme.', type: 'view', embed: true, adminOnly: true },
  "Translations": { kind: 'link', label: 'Translations', href: '/translations', description: 'Every translatable item and its status in each language, in one table.', type: 'view', embed: true },
  "Redirects": { kind: 'link', label: 'Redirects', href: collectionRoute('redirects'), description: 'Create and manage URL redirects.', type: 'collection', embed: true },
  "Google Analytics": { kind: 'link', label: 'Google Analytics', href: 'https://analytics.google.com/', description: 'Open Google Analytics in a new tab to see your reports.', type: 'external' },
  "Tracking events": { kind: 'link', label: 'Tracking events', href: collectionRoute('tracking-events'), description: 'Clicks, form submits, page views, scroll depth and time on page that send events to your platforms.', type: 'collection', embed: true },
  "Design locks": { kind: 'link', label: 'Design locks', href: '/design-locks', description: 'Lock fonts, colours, spacing and other settings in the visual builder and emails so editors cannot change them.', type: 'view', embed: true },
  "Options pages": { kind: 'link', label: 'Options pages', href: '/options', description: 'Site-wide field values, such as contact details and opening hours.', type: 'view', embed: true },
  "Shop settings": { kind: 'link', label: 'Shop settings', href: '/shop-settings', description: 'Units, payments, shipping, invoices, gift cards, checkout and emails', type: 'view', embed: true, replaces: ['shop-settings', 'shop-extra-settings', 'payment-settings', 'shipping-settings'] },
  "Categories": { kind: 'link', label: 'Categories', href: '/categories', description: 'Nested categories for the shop and the blog: add, move and reorder.', type: 'view', embed: true, adminOnly: true },
  "Display currencies": { kind: 'link', label: 'Display currencies', href: '/display-currencies', description: 'Show prices in other currencies. Shoppers always pay in the shop currency.', type: 'view', embed: true },
  "Wholesale": { kind: 'link', label: 'Wholesale', href: '/wholesale', description: 'Approve wholesale applications and tag customers. Wholesale mode, hidden prices and the minimum order are in Shop switches.', type: 'view', embed: true },
  "Price tiers": { kind: 'link', label: 'Price tiers', href: '/price-tiers', description: 'Wholesale prices and quantity breaks. Shoppers always pay in the shop currency.', type: 'view', embed: true },
  "Product feeds": { kind: 'link', label: 'Product feeds', href: '/product-feeds', description: 'Feeds for Google, Meta, Pinterest and others, each with its own address, currency and price tier.', type: 'view', embed: true },
  "Pricing preview": { kind: 'link', label: 'Pricing preview', href: '/pricing-preview', description: 'See what a customer would pay for a cart, with the tiers and pricing rules that apply.', type: 'view', embed: true },
    "Abandoned cart emails": { kind: 'link', label: 'Abandoned cart emails', href: '/shop-settings', description: 'Sent to shoppers who leave items in their cart. Their delays are set under Shop settings > Emails.', type: 'view', },
  "Automations": { kind: 'link', label: 'Automations', href: '/automations', description: 'Recurring tasks and flows, such as a weekly article that someone approves.', type: 'view', embed: true, adminOnly: true },
  "Notifications": { kind: 'link', label: 'Notifications', href: '/notifications', description: 'Send an email or push when an order is paid, a form is sent, a booking is made and more.', type: 'view', embed: true },
  "Email testing": { kind: 'link', label: 'Email testing', href: '/email-testing', description: 'Check the email connection, send test copies of each email and check the sending domain.', type: 'view', embed: true, adminOnly: true },
  "Suppression list": { kind: 'link', label: 'Suppression list', href: '/email-suppressions', description: 'Addresses that get no bulk or reminder email. Search the list and remove an address.', type: 'view', embed: true, adminOnly: true },
  "Email log": { kind: 'link', label: 'Email log', href: collectionRoute('email-log'), description: 'Every email the site has sent, with a resend button.', type: 'collection', embed: true },
  "Cache tools": { kind: 'link', label: 'Cache tools', href: '/cache-tools', description: 'Clear saved page copies now, and switch Cloudflare development mode on or off.', type: 'view', embed: true },
  "Custom elements": { kind: 'link', label: 'Custom elements', href: '/custom-elements', description: 'Build your own elements from HTML, CSS and JavaScript. They run in an isolated frame, on published pages only. Admin only.', type: 'view', embed: true },
  "Product templates": { kind: 'link', label: 'Product templates', href: '/product-templates', description: 'Give one product, category or tag its own page layout and CSS. The first matching template wins. Admin only.', type: 'view', embed: true },
  "Front-end files": { kind: 'link', label: 'Front-end files', href: '/frontend-files', description: 'Add Bootstrap, Tailwind, Font Awesome or any other stylesheet or script by its web address, for the public site and customer portal. Shine and Spark load from their releases. Admin only.', type: 'view', embed: true },
  "Authentication overview": { kind: 'link', label: 'Authentication overview', href: '/authentication', description: 'Every sign-in method in one list: password, magic link, email code, passkeys, two-step and each social provider, with its status and where to change it.', type: 'view', embed: true },
  "API builder": { kind: 'link', label: 'API builder', href: '/api-builder', description: 'Build custom endpoints on the site API: pick a collection and fields, set filters, limits and which keys may call them, try them, and download the developer guide.', type: 'view', embed: true },
  "External embeds": { kind: 'link', label: 'External embeds', href: '/external-embeds', description: 'Forms shown on other websites: turn embedding on, choose the websites allowed, and copy the snippet. Submissions stay in Forms.', type: 'view', embed: true },
  "Webhooks": { kind: 'link', label: 'Webhooks', href: '/webhooks', description: 'Send signed webhooks to other systems when content, orders, forms or accounts change. Test them, see every delivery, and replay failed ones.', type: 'view', embed: true },
  "Privacy requests": { kind: 'link', label: 'Privacy requests', href: '/privacy', description: 'Customer requests to delete their data, with 30-day deadlines. Approve or reject them, and erase the data. Order totals are kept for tax records.', type: 'view', embed: true },
  "Rate limit rules": { kind: 'link', label: 'Rate limit rules', href: '/security/rate-rules', description: 'Limit requests per address to one path, such as a form or API route. Admin only.', type: 'view', embed: true },
  "Sign-up by email domain": { kind: 'link', label: 'Sign-up by email domain', href: '/security/domain-signup', description: 'People whose confirmed email is on a listed domain get a set role without an invite. Never the admin role. Admin only.', type: 'view', embed: true },
  "IP lists": { kind: 'link', label: 'IP lists', href: '/security/ip-lists', description: 'Block an address or range, or allow one that must always get in. Admin only.', type: 'view', embed: true },
  "Content-Security-Policy builder": { kind: 'link', label: 'Content-Security-Policy builder', href: '/security/csp', description: 'Pick which sites may load scripts, styles, fonts, images and frames. Test in report-only mode, see violations and allow a host with one click. Admin only.', type: 'view', embed: true },
  "Banned accounts": { kind: 'link', label: 'Banned accounts', href: '/security/bans', description: 'Stop an account from signing in, with an internal reason and an optional end date. Signs the person out at once. Admin only.', type: 'view', embed: true },
  "API keys": { kind: 'link', label: 'API keys', href: '/security/api-keys', description: 'Create and revoke keys for scripts that call the site API. Admins see and revoke every key.', type: 'view', embed: true },
  "Sign in as customer": { kind: 'link', label: 'Sign in as customer', href: '/security/impersonation', description: 'Admins: open a customer account for a short time, with a reason. Every start and stop is recorded in the history here.', type: 'view', embed: true },
  "Organizations": { kind: 'link', label: 'Organizations', href: '/security/organizations', description: 'Admins: every customer organization with its member count, and delete one. Switch the feature on above.', type: 'view', embed: true },
  "Password groups": { kind: 'link', label: 'Password groups', href: '/security/password-groups', description: 'Shared passwords that protect many pages, posts, products and events. Create, rotate or delete a group and see which content uses it.', type: 'view', embed: true },
  "Activity log": { kind: 'link', label: 'Activity log', href: '/security/activity', description: 'What people do (sign-ins, edits, publishes, setting changes, exports), filterable by person, event, collection and date, with a CSV download and a clear that keeps its own record.', type: 'view', embed: true, adminOnly: true },
  "Security audit": { kind: 'link', label: 'Security audit', href: '/security/audit', description: 'Every sign-in, failed attempt, lockout and account security change, newest first, filterable by event or account.', type: 'view', embed: true, adminOnly: true },
  "More sign-in providers": { kind: 'link', label: 'More sign-in providers', href: '/security/sign-in-providers', description: 'Admins: set up X, LinkedIn, TikTok, Slack, a free-form OpenID Connect provider and Google One Tap. Google, GitHub, Apple, Facebook, Microsoft and Discord are set up above in Social login.', type: 'view', embed: true, adminOnly: true },
  "Approval flows": { kind: 'link', label: 'Approval flows', href: '/security/approval-flows', description: 'Build flows that ask a person to approve before something happens, such as publishing a page. Pick what starts the flow, who must approve, and what they decide.', type: 'view', embed: true, adminOnly: true },
  "Automated emails": { kind: 'link', label: 'Automated emails', href: '/email-templates', description: 'Create an email or text, choose the event that sends it and how long before or after, then design it in the email builder with merge tags and previews.', type: 'view', embed: true, adminOnly: true },
  "Database": { kind: 'link', label: 'Database', href: '/database', description: 'Per-feature table usage and cleanup.', type: 'view', embed: true },
  "Legacy blocks": { kind: 'link', label: 'Legacy blocks', href: '/legacy-blocks', description: 'Count the first-generation blocks still on pages and convert them to editable sections, with a backup and undo.', type: 'view', embed: true },
  "Single sign-on": { kind: 'link', label: 'Single sign-on', href: '/sso', description: 'Let an organisation sign in with its own OpenID Connect provider, with verified email domains and an option to require it. Switch the feature on in Site Settings.', type: 'view', embed: true },
  "AI agent access": { kind: 'link', label: 'AI agent access', href: '/agent-access', description: 'Scoped, capped, revocable tokens for connected AI tools, with a log of everything they do. Switch the feature on in Site Settings.', type: 'view', embed: true },
  "Past due members": { kind: 'link', label: 'Past due members', href: '/past-due-members', description: 'Members whose renewal payment failed, with retry now and end now. Retry days and grace period are in Members settings. Switch the feature on in Site Settings.', type: 'view', embed: true },
  "Unused tables": { kind: 'link', label: 'Unused tables', href: '/unused-tables', description: 'Super admin: tables of sections that are switched off, with row counts and size. Export, then delete one at a time.', type: 'view', embed: true },
  "Reference sources": { kind: 'link', label: 'Reference sources', href: '/references', description: 'Shine and Spark: pinned versions and whether a newer one exists.', type: 'view', embed: true },
  "Site health": { kind: 'link', label: 'Site health', href: '/site-health', description: 'Storage, scheduled job health, versions and warnings.', type: 'view', embed: true },
  "Scheduled tasks": { kind: 'link', label: 'Scheduled tasks', href: '/scheduled-tasks', description: 'Every timed job, its last result and what is waiting to go live.', type: 'view', embed: true },
  "Users": { kind: 'link', label: 'Users', href: collectionRoute('users'), description: 'Manage admin user accounts.', type: 'collection', embed: true },
  "Audit log": { kind: 'link', label: 'Audit log', href: collectionRoute('audit-log'), description: 'View a record of all admin changes.', type: 'collection', embed: true },
  "Error log": { kind: 'link', label: 'Error log', href: collectionRoute('error-log'), description: 'Errors the site ran into, with repeats counted once.', type: 'collection', embed: true },
  "Roles": { kind: 'link', label: 'Roles', href: '/roles', description: 'Manage role permissions with a matrix grid.', type: 'view', embed: true },
  "Export and import": { kind: 'link', label: 'Export and import', href: '/settings-transfer', description: 'Export settings, content and users, or import them from another site.', type: 'view', embed: true },
  "Admin colour": { kind: 'link', label: 'Admin colour', href: '/admin-accent', description: 'The admin accent picked from a brand colour, used only where it passes the contrast check.', type: 'view', embed: true, adminOnly: true },
  "AI writing rules": { kind: 'link', label: 'AI writing rules', href: '/ai-writing', description: 'AI skills, words to avoid, house rules and real copy samples that every AI writing task follows.', type: 'view', embed: true, adminOnly: true },
  "Points and streaks": { kind: 'link', label: 'Points and streaks', href: '/rewards-settings', description: 'Switch points, streaks and badges on or off, and choose the roles that take part.', type: 'view', embed: true, adminOnly: true },
  "Find and replace": { kind: 'link', label: 'Find and replace', href: '/find-replace', description: 'Change a word or phrase across pages, posts, products and events. Preview first.', type: 'view', embed: true },
  "Bulk create": { kind: 'link', label: 'Bulk create', href: '/bulk-create', description: 'Make many draft pages, posts or products at once from a list of titles or a CSV, with a plan, clash check and undo.', type: 'view', embed: true },
  "Import pages and posts": { kind: 'link', label: 'Import pages and posts', href: '/import-content', description: 'Bring content in from a WordPress export or a CSV file. Imported items are saved as drafts.', type: 'view', embed: true },
  "Interface languages": { kind: 'link', label: 'Interface languages', href: '/interface-languages', description: 'The languages the admin screens can be shown in.', type: 'view', embed: true, adminOnly: true, onOpen: true },
  "Template libraries": { kind: 'link', label: 'Template libraries', href: '/settings/template-libraries', description: 'Libraries of ready-made templates, with test token and install.', type: 'view', embed: true, adminOnly: true },
}

/** Connection fields that sit inside a group with other settings: shown on Integrations, hidden where they used to be. */
const CAPTCHA_FIELDS = ['akismetKey', 'captchaProvider', 'turnstileSiteKey', 'turnstileSecretKey', 'recaptchaSiteKey', 'recaptchaSecretKey', 'captchaAppearance', 'checkCaptchaKeys', 'recaptchaMinScore']
const STREAM_FIELDS = ['streamAccountId', 'streamApiToken']

const AD_NETWORK_GROUPS = ['adsense', 'gam', 'prebid']
const SEARCH_GROUPS = ['verification', 'indexNow']

/** On a tab that uses a connection: the way to where it is set up, on System > Integrations. */
const setUp = (label: string, anchor: string, heading?: string): LinkSection => ({ kind: 'link', label, href: `/settings/system#integrations/${anchor}`, description: 'Set up under System > Integrations.', type: 'view', ...(heading ? { heading } : {}) })

const g = (slug: string, part?: Omit<GlobalSection, 'kind' | 'slug'>): GlobalSection => ({ kind: 'global', slug, ...part })
/** One group of the Integrations global as its own section, anchored at `#integrations/integrations-<group>`. */
const ig = (group: string, title: string, description: string, heading: string): GlobalSection => g('integrations', { key: `integrations-${group}`, onlyGroups: [group], title, description, heading })
const l = (label: string, extra?: Pick<LinkSection, 'bare' | 'heading'>): LinkSection => {
  const link = LINKS[label]
  if (!link) throw new Error(`Unknown settings link: ${label}`)
  return extra ? { ...link, ...extra } : link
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
        description: "Site name, logo, favicon and business details.",
        sections: [g('site-settings', { excludeGroups: ['features', 'theme', 'pageEffects'] }), g('site-details'), setUp('Map and weather keys', 'embed-maps-and-weather')],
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
        sections: [g('language-settings'), l("Interface languages")],
      },
      {
        key: 'features',
        label: "Features",
        description: "Switch sections of the site on or off. Turning a feature off hides its menu items and public pages and never deletes data.",
        sections: [g('site-settings', { onlyGroups: ['features'], title: 'Feature switches', description: 'Shop, events, bookings, members and every other optional section, in one list.' })],
      },
      {
        key: 'speed',
        label: "Speed",
        description: "Caching and performance.",
        topCard: 'pagespeed-worst',
        sections: [g('speed-settings'), l("Cache tools"), l("Front-end files")],
      },

    ],
  },
  {
    key: 'design',
    path: '/settings/design',
    title: "Design",
    description: "Theme, cookie banner and design locks.",
    tabs: [
      {
        key: 'theme',
        label: "Theme",
        description: "Colours, text, buttons, tables, forms and layout for the whole site, and the fonts you can pick from.",
        sections: [l("Theming"), l("Admin colour"), g('site-settings', { key: 'fonts', onlyGroups: ['theme'], title: 'Installed fonts and basic look', description: 'Install fonts here, then use them under Theming. Also the site heading and body font, button style, corners and hover effect.' })],
      },
      {
        key: 'portal',
        label: "Customer portal",
        description: "The look of the customer portal, separate from the website theme.",
        sections: [l("Portal look", { bare: true })],
      },
      {
        key: 'cookie-banner',
        label: "Cookie banner",
        description: "Banner text, colours, preview and consent log.",
        sections: [l("Cookie consent")],
      },
      {
        key: 'effects',
        label: "Effects",
        description: "Page effects such as animation and motion.",
        sections: [g('site-settings', { onlyGroups: ['pageEffects'], title: 'Effects', description: 'Page effects and motion for the public site.' })],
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
        description: "Blog, FAQ, forms, media library and ads.",
        sections: [g('blog-settings'), g('faq-settings'), g('form-settings', { hideWithin: CAPTCHA_FIELDS }), g('media-settings', { excludeGroups: ['stock'], hideWithin: STREAM_FIELDS }), g('ad-settings', { title: 'Ads', description: 'Ad label, privacy and ads.txt. Units, placements and the report are under Monetize.', excludeGroups: AD_NETWORK_GROUPS }), setUp('Ad networks', 'ad-settings-networks'), setUp('CAPTCHA and Akismet keys', 'form-settings-captcha'), setUp('Stock photo keys', 'media-settings-stock'), setUp('Cloudflare Stream', 'media-settings-stream'), l("Options pages"), l("Categories")],
      },
      {
        key: 'shop',
        label: "Shop",
        description: "Units, payments, shipping, checkout, invoices, gift cards and shop switches.",
        sections: [l("Shop settings", { bare: true }), g('shop-settings'), g('payment-settings', { excludeGroups: ['stripe', 'paypal'] }), g('shipping-settings', { excludeGroups: CARRIER_GROUPS }), g('shop-extra-settings'), setUp('Stripe and PayPal', 'payment-settings-stripe'), setUp('Shipping carriers', 'shipping-settings-carriers')],
      },


      {
        key: 'pricing',
        label: "Pricing",
        description: "Display currencies, price tiers, wholesale and product feeds.",
        sections: [l("Display currencies"), l("Price tiers"), l("Wholesale"), l("Product feeds"), l("Pricing preview")],
      },
      {
        key: 'translations',
        label: "Translations",
        description: "Every translatable item and its status in each language, in one table.",
        sections: [l("Translations", { bare: true })],
      },
      {
        key: 'members',
        label: "Members",
        description: "Membership options and failed renewals. Add and change members in bulk on the Users page.",
        sections: [g('member-settings'), l("Past due members")],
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
        sections: [g('seo-settings', { excludeGroups: SEARCH_GROUPS }), setUp('Search engine verification and IndexNow', 'seo-settings-search')],
      },
      {
        key: 'tracking',
        label: "Tracking",
        description: "Choose which actions send events. Connections are under System > Integrations.",
        topCard: 'tracking-tags',
        sections: [l("Tracking events"), l("Google Analytics"), setUp('Google connection', 'embed-google-connection'), setUp('Facebook and TikTok connections', 'embed-tracking-connections')],
      },
      {
        key: 'email-designer',
        label: "Emails & SMS",
        description: "Emails and texts that send on an event such as checkout or a booking, built in the email builder, plus the general email settings.",
        sections: [
          l("Automated emails", { bare: true }),
          setUp('Email and text providers', 'integrations-communications', 'General settings'),
          g('email-brand', { heading: 'General settings' }),
          g('email-settings', { heading: 'General settings' }),
          g('email-templates', { heading: 'General settings' }),
          g('email-schedule', { heading: 'General settings', title: 'Automated emails', description: 'Switch each automatic email on or off, and set the timing of reminders.', switchList: true }),
          l("Abandoned cart emails", { heading: 'General settings' }),
          l("Notifications", { heading: 'General settings' }),
        ],
      },
      {
        key: 'delivery',
        label: "Delivery",
        description: "Check the email connection, send test emails and check the sending domain.",
        sections: [l("Email testing", { bare: true })],
      },
      {
        key: 'suppressions',
        label: "Suppression list",
        description: "Addresses that get no bulk or reminder email.",
        sections: [l("Suppression list", { bare: true })],
      },
      {
        key: 'log',
        label: "Log",
        description: "Communications log: every email the site has sent, with a resend button.",
        sections: [l("Email log", { bare: true })],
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
        description: "Password rules and every way people can sign in. Social login, single sign-on and more providers are under System > Integrations.",
        sections: [g('security-settings', { excludeGroups: ['socialLogin', 'approval'] }), setUp('Social login', 'security-settings'), l("Authentication overview"), l("Sign-up by email domain")],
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
        key: 'privacy',
        label: "Privacy",
        description: "Customer privacy requests and data erasure.",
        sections: [l("Privacy requests")],
      },
      {
        key: 'activity-log',
        label: "Activity log",
        description: "What people do on the site, newest first.",
        sections: [l("Activity log")],
      },
      {
        key: 'security-audit',
        label: "Security audit",
        description: "Sign-ins, failed attempts, lockouts and account security changes.",
        sections: [l("Security audit")],
      },
      {
        key: 'audit-log',
        label: "Audit log",
        description: "A record of every admin change.",
        sections: [l("Audit log")],
      },
    ],
  },
  {
    key: 'automations',
    path: '/settings/automations',
    title: "Automations",
    description: "Recurring tasks, approvals, and everything the site does by itself.",
    tabs: [
      {
        key: 'flows',
        label: "Automations",
        description: "Pick what starts it, then what happens next: write an article, ask someone to approve, create a task, send an email.",
        sections: [l("Automations", { bare: true })],
      },
      {
        key: 'approvals',
        label: "Approvals",
        description: "Ask someone to approve a draft before it goes live. They approve it from their task list.",
        sections: [l("Approval flows", { bare: true }), g('security-settings', { key: 'security-settings-approval', onlyGroups: ['approval'], title: 'Content approval rules', description: 'Switch approval on or off, set how many approvals each content type needs without a flow, and choose who may approve their own work.' })],
      },
      {
        key: 'more',
        label: "Alerts and jobs",
        description: "Other things the site does by itself: alerts, webhooks and timed jobs.",
        sections: [l("Notifications"), l("Webhooks"), l("Scheduled tasks")],
      },
    ],
  },
  {
    key: 'system',
    path: '/settings/system',
    title: "System",
    description: "Integrations, advanced tools, backups and health.",
    tabs: [
      {
        key: 'integrations',
        label: "Integrations",
        description: "Everything that connects the site to other services: AI, payments, analytics, maps, email, storage, third-party keys, social and single sign-on, API keys, webhooks, embeds, AI agents and template libraries.",
        // One dropdown per platform, under a heading for its kind. Each one saves only its own fields.
        sections: [
          g('seo-settings', { key: 'seo-settings-search', onlyGroups: SEARCH_GROUPS, title: 'Search engine verification', description: 'Bing and Pinterest codes, and IndexNow.', heading: 'Analytics and ads' }),
          g('ad-settings', { key: 'ad-settings-networks', onlyGroups: AD_NETWORK_GROUPS, title: 'Ad networks', description: 'AdSense, Google Ad Manager and Prebid accounts.', heading: 'Analytics and ads' }),
          l("Google connection", { heading: 'Analytics and ads' }),
          l("Tracking connections", { heading: 'Analytics and ads' }),
          ig('google', 'Google', 'Analytics 4, Tag Manager, Search Console, Maps and PageSpeed keys.', 'Analytics and ads'),
          ig('clarity', 'Microsoft Clarity', 'Session recordings and heatmaps.', 'Analytics and ads'),
          ig('metaPixel', 'Meta Pixel', 'Facebook and Instagram ad events.', 'Analytics and ads'),
          ig('tiktokPixel', 'TikTok pixel', 'TikTok ad events.', 'Analytics and ads'),
          g('integrations', { key: 'integrations-ai', onlyFields: ['aiProviders', 'checkAiKeys'], title: 'AI keys', description: 'View, add, edit and delete the key for each AI provider, and pick which one to use.', heading: 'AI and translation' }),
          g('integrations', { key: 'integrations-ai-models', onlyFields: ['aiClaudeModel', 'aiOpenaiModel', 'aiMonthlyCapUsd', 'blogSavedPrompts'], title: 'AI models and spend', description: 'Claude and OpenAI models, the monthly spend cap and saved prompts.' }),
          ig('translation', 'Machine translation', 'Google Cloud Translation or DeepL, for translating pages.', 'AI and translation'),
          ig('communications', 'Email and text messages', 'The provider that sends email and texts from the site.', 'Email and text'),
          l("Maps and weather", { heading: 'Maps and weather' }),
          g('payment-settings', { key: 'payment-settings-stripe', onlyGroups: ['stripe'], title: 'Stripe', description: 'Card payments.', heading: 'Payments' }),
          g('payment-settings', { key: 'payment-settings-paypal', onlyGroups: ['paypal'], title: 'PayPal', description: 'PayPal checkout.', heading: 'Payments' }),
          g('shipping-settings', { key: 'shipping-settings-carriers', onlyGroups: CARRIER_GROUPS, title: 'Shipping carriers', description: 'Keys for each carrier. Test them under Shop settings, Shipping.', heading: 'Shipping' }),
          g('media-settings', { key: 'media-settings-stock', onlyGroups: ['stock'], title: 'Stock photos', description: 'Unsplash, Pexels and Pixabay keys.', heading: 'Media and storage' }),
          g('media-settings', { key: 'media-settings-stream', onlyGroups: ['video'], showWithin: STREAM_FIELDS, title: 'Cloudflare Stream', description: 'Account ID and token for video.', heading: 'Media and storage' }),
          g('backup-settings', { key: 'backup-settings-destination', onlyGroups: ['destination'], title: 'Backup storage', description: 'Where backups are sent: R2, S3, FTP or SFTP.', heading: 'Media and storage' }),
          g('integrations', { key: 'integrations-social', onlyFields: ['socialAccounts'], title: 'Social feeds and reviews', description: 'Accounts the Social feed and Reviews elements show posts from.', heading: 'Social feeds' }),
          ig('recaptcha', 'reCAPTCHA', 'Spam protection for forms.', 'Security and speed'),
          g('form-settings', { key: 'form-settings-captcha', onlyGroups: ['spam'], showWithin: CAPTCHA_FIELDS, title: 'CAPTCHA and Akismet', description: 'Site-wide Turnstile or reCAPTCHA keys and the Akismet key.', heading: 'Security and speed' }),
          ig('cloudflare', 'Cloudflare cache purge', 'Clears the cache when you publish. Not used for email.', 'Security and speed'),
          g('security-settings', { onlyGroups: ['socialLogin'], title: 'Social login', description: 'Sign in with Google, GitHub, Apple, Facebook, Microsoft or Discord. You create your own app with each provider and paste its credentials here.', heading: 'Sign-in' }),
          l("More sign-in providers", { heading: 'Sign-in' }),
          l("Single sign-on", { heading: 'Sign-in' }),
          l("API keys", { heading: 'Developers' }),
          l("API builder", { heading: 'Developers' }),
          l("Webhooks", { heading: 'Developers' }),
          l("External embeds", { heading: 'Developers' }),
          l("AI agent access", { heading: 'Developers' }),
          l("Template libraries", { heading: 'Developers' }),
          ig('custom', 'Custom keys', 'Your own keys for custom code and embeds.', 'Developers'),
        ],
      },
      {
        key: 'ai-writing',
        label: "AI writing",
        description: "How every AI writing task sounds: the brand voice, words to avoid, house rules, real copy samples and AI skills. Applies to the blog builder, chatbot, page builder, assistant and site planner. Provider keys, models and the spend cap are under Integrations.",
        sections: [
          g('integrations', { key: 'integrations-ai-voice', onlyFields: ['blogBrandVoice'], title: 'Brand voice', description: 'Up to 600 characters on how the site sounds. Sent with every AI writing request.', heading: 'Voice' }),
          l('AI writing rules', { heading: 'Rules' }),
          setUp('AI providers and keys', 'integrations-ai'),
        ],
      },
      {
        key: 'rewards',
        label: "Rewards",
        description: "Points, streaks and badges in the admin for real work. One switch for the whole site.",
        sections: [l('Points and streaks')],
      },
      {
        key: 'advanced',
        label: "Advanced",
        description: "Custom elements, product templates, and bulk content tools.",
        sections: [l("Custom elements"), l("Product templates"), l("Find and replace"), l("Bulk create"), l("Import pages and posts"), l("Legacy blocks")],
      },
      {
        key: 'backups',
        label: "Backups and transfer",
        description: "Backups, and export or import of settings and content.",
        sections: [g('backup-settings', { excludeGroups: ['destination'] }), l("Export and import"), setUp('Backup storage', 'backup-settings-destination')],
      },
      {
        key: 'health',
        label: "Health",
        description: "Site health, scheduled tasks, logs, database and updates.",
        sections: [l("Site health"), l("Scheduled tasks"), l("Error log"), l("Database"), l("Unused tables"), l("Reference sources"), l("Site updates")],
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
  '/settings/communication': '/settings/marketing#email-designer',
  '/settings/speed': '/settings/site#speed',
  '/settings/data-system': '/settings/system#health',
}

/**
 * The screens that open inside a settings tab (Theming, Roles, Interface languages and the rest), for search lists such
 * as the Ctrl+K palette. Admins only: other people get links to the screens they may open, not embedded cards.
 */
export function embeddedScreens(): Array<{ key: string; label: string; description: string; where: string; path: string }> {
  return SETTINGS_PAGES.flatMap((page) =>
    page.tabs.flatMap((tab) =>
      tab.sections
        .filter((s): s is LinkSection => s.kind === 'link' && Boolean(s.embed))
        .map((s) => ({
          key: `${page.key}:${tab.key}:${embedSectionKey(s.label)}`,
          label: s.label,
          description: s.description,
          where: `${page.title}, ${tab.label}`,
          path: `${page.path}#${tab.key}/${embedSectionKey(s.label)}`,
        })),
    ),
  )
}

/** Where a global's form lives now: page path, tab key and section (the global's slug). Null when no page shows it. */
export function locateSettingsGlobal(slug: string): { path: string; tab: string; section: string } | null {
  for (const page of SETTINGS_PAGES) {
    for (const tab of page.tabs) {
      const hit = tab.sections.find((s): s is GlobalSection => s.kind === 'global' && s.slug === slug)
      if (hit) return { path: page.path, tab: tab.key, section: hit.key ?? slug }
    }
  }
  return null
}
