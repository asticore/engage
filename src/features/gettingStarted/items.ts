import { adminCollectionPath } from '@/admin/adminPaths'
import type { FeatureKey } from '@/features/registry'

/**
 * The setup tasks every site starts with, grouped by category. Each becomes a task on the homepage list with the
 * key `setup:<id>` (see homeTasks.ts). The wording is copied into the task when it is added; the link is always
 * read from here, so a moved admin screen does not leave old tasks pointing at nothing.
 */

export type GettingStartedItem = {
  id: string
  category: string
  title: string
  help: string
  href: string
  /** Only a task while this section is on, such as the shop picked in the setup questions. */
  feature?: FeatureKey
}

export const GETTING_STARTED_ITEMS: GettingStartedItem[] = [
  // Site basics
  {
    id: 'site-name-logo',
    category: 'Site basics',
    title: 'Add your site name and logo',
    help: 'Add your site name and logo in General settings.',
    href: '/settings/site',
  },
  {
    id: 'header',
    category: 'Site basics',
    title: 'Create your header template',
    help: 'Make your header as a template: logo, menu, announcement bar, sticky or transparent.',
    href: '/templates',
  },
  {
    id: 'footer',
    category: 'Site basics',
    title: 'Create your footer template',
    help: 'Make your footer as a template: links, contact, socials and copyright.',
    href: '/templates',
  },
  {
    id: 'social-links',
    category: 'Site basics',
    title: 'Add your social links',
    help: 'Add your social media profiles in General settings.',
    href: '/settings/site',
  },

  {
    id: 'privacy-policy',
    category: 'Site basics',
    title: 'Check your privacy policy and cookie notice',
    help: 'Read the starter privacy policy page, change it to match your business, and check it is linked under Site pages.',
    href: '/settings/site#pages-urls',
  },

  // Content
  {
    id: 'first-page',
    category: 'Content',
    title: 'Publish your first page',
    help: 'Create and publish at least one page to get started.',
    href: adminCollectionPath('pages', ''),
  },
  {
    id: 'seo-basics',
    category: 'Content',
    title: 'Fill in the SEO basics',
    help: 'Add page titles and descriptions in the SEO tab when editing pages.',
    href: '/settings/marketing#seo',
  },

  {
    id: 'first-approval',
    category: 'Content',
    title: 'Set up your first approval',
    help: 'Choose who must approve an article or page before it goes live.',
    href: '/settings/automations#approvals',
  },

  // Connect services
  {
    id: 'connect-google',
    category: 'Connect services',
    title: 'Connect Google',
    help: 'Add GA4, GTM, or Search Console codes in Marketing & SEO settings.',
    href: '/settings/marketing#seo',
  },

  {
    id: 'social-login',
    category: 'Connect services',
    title: 'Set up social login (optional)',
    help: 'Let customers sign in with Google, GitHub, Apple, Facebook, Microsoft or Discord. Each one has a step-by-step guide under Security > Social login. Skip it if you do not need it.',
    href: '/settings/security',
  },

  // Communication
  {
    id: 'email-provider',
    category: 'Communication',
    title: 'Connect an email provider',
    help: 'Configure your email service for forms and notifications.',
    href: '/settings/marketing#delivery',
  },

  // Shop
  {
    id: 'shop-details',
    category: 'Shop',
    title: 'Set up your shop',
    help: 'Check the currency, units, shipping, invoices and checkout in Shop settings.',
    href: '/settings/content-commerce#shop',
    feature: 'ecommerce',
  },
  {
    id: 'first-product',
    category: 'Shop',
    title: 'Add your first product',
    help: 'Add a product with a price and a photo, then publish it.',
    href: adminCollectionPath('products', ''),
    feature: 'ecommerce',
  },
  {
    id: 'payments',
    category: 'Shop',
    title: 'Take payments',
    help: 'Connect Stripe or PayPal in Shop settings.',
    href: '/settings/content-commerce#shop',
    feature: 'ecommerce',
  },

  // Security
  {
    id: 'security',
    category: 'Security',
    title: 'Review your security settings',
    help: 'Enable 2FA and review access controls in Security settings.',
    href: '/settings/security',
  },
  {
    id: 'backups-enabled',
    category: 'Security',
    title: 'Turn on backups',
    help: 'Enable automatic backups in Data & System settings.',
    href: '/settings/system#backups',
  },

  // Go live
  {
    id: 'custom-domain',
    category: 'Go live',
    title: 'Connect your domain',
    help: 'Configure your custom domain and enable HTTPS.',
    href: '/settings/site',
  },
  {
    id: 'redirects',
    category: 'Go live',
    title: 'Set up redirects',
    help: 'Create redirects for old URLs in Content settings.',
    href: '/settings/site#pages-urls/redirects',
  },
]
