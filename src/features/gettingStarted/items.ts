import { adminCollectionPath } from '@/admin/adminPaths'
import type { FeatureKey } from '@/features/registry'

/**
 * The setup tasks every site starts with, in site path order (stage by stage). Each becomes a task on the homepage list with the
 * key `setup:<id>` (see homeTasks.ts). The wording is copied into the task when it is added; the link is always
 * read from here, so a moved admin screen does not leave old tasks pointing at nothing.
 */

/** The stages of the site path, in order. */
export const PATH_STAGES = ['launch', 'found', 'sell', 'run', 'grow'] as const
export type PathStage = (typeof PATH_STAGES)[number]

export type GettingStartedItem = {
  id: string
  stage: PathStage
  category: string
  title: string
  help: string
  href: string
  /** Only a task while this section is on, such as the shop picked in the setup questions. */
  feature?: FeatureKey
}

export const GETTING_STARTED_ITEMS: GettingStartedItem[] = [
  // Stage: launch
  {
    id: 'site-name-logo',
    stage: 'launch',
    category: 'Site basics',
    title: 'Add your site name and logo',
    help: 'Add your site name and logo in General settings.',
    href: '/settings/site',
  },
  {
    id: 'first-page',
    stage: 'launch',
    category: 'Content',
    title: 'Publish your first page',
    help: 'Create and publish at least one page to get started.',
    href: adminCollectionPath('pages', ''),
  },
  {
    id: 'custom-domain',
    stage: 'launch',
    category: 'Go live',
    title: 'Connect your domain',
    help: 'Configure your custom domain and enable HTTPS.',
    href: '/settings/site',
  },
  {
    id: 'header',
    stage: 'launch',
    category: 'Site basics',
    title: 'Create your header template',
    help: 'Make your header as a template: logo, menu, announcement bar, sticky or transparent.',
    href: '/templates',
  },
  {
    id: 'footer',
    stage: 'launch',
    category: 'Site basics',
    title: 'Create your footer template',
    help: 'Make your footer as a template: links, contact, socials and copyright.',
    href: '/templates',
  },
  {
    id: 'privacy-policy',
    stage: 'launch',
    category: 'Site basics',
    title: 'Check your privacy policy and cookie notice',
    help: 'Read the starter privacy policy page, change it to match your business, and check it is linked under Site pages.',
    href: '/settings/site#pages-urls',
  },

  // Stage: found
  {
    id: 'seo-basics',
    stage: 'found',
    category: 'Content',
    title: 'Fill in the SEO basics',
    help: 'Add page titles and descriptions in the SEO tab when editing pages.',
    href: '/settings/marketing#seo',
  },
  {
    id: 'connect-google',
    stage: 'found',
    category: 'Connect services',
    title: 'Connect Google',
    help: 'Add GA4, GTM, or Search Console codes in Marketing & SEO settings.',
    href: '/settings/marketing#seo',
  },
  {
    id: 'sitemap',
    stage: 'found',
    category: 'Get found',
    title: 'Check your sitemap',
    help: 'Your sitemap is made for you. Send it to Google from the Google connection page so your pages are found sooner.',
    href: '/google-connection',
  },
  {
    id: 'first-post',
    stage: 'found',
    category: 'Get found',
    title: 'Publish your first post',
    help: 'Write and publish one post. It gives search engines something new to read.',
    href: adminCollectionPath('posts', ''),
    feature: 'blog',
  },
  {
    id: 'social-links',
    stage: 'found',
    category: 'Site basics',
    title: 'Add your social links',
    help: 'Add your social media profiles in General settings.',
    href: '/settings/site',
  },
  {
    id: 'redirects',
    stage: 'found',
    category: 'Go live',
    title: 'Set up redirects',
    help: 'Create redirects for old URLs in Content settings.',
    href: '/settings/site#pages-urls/redirects',
  },

  // Stage: sell
  {
    id: 'shop-details',
    stage: 'sell',
    category: 'Shop',
    title: 'Set up your shop',
    help: 'Check the currency, units, shipping, invoices and checkout in Shop settings.',
    href: '/settings/content-commerce#shop',
    feature: 'ecommerce',
  },
  {
    id: 'payments',
    stage: 'sell',
    category: 'Shop',
    title: 'Take payments',
    help: 'Connect Stripe or PayPal in Shop settings.',
    href: '/settings/content-commerce#shop',
    feature: 'ecommerce',
  },
  {
    id: 'first-product',
    stage: 'sell',
    category: 'Shop',
    title: 'Add your first product',
    help: 'Add a product with a price and a photo, then publish it.',
    href: adminCollectionPath('products', ''),
    feature: 'ecommerce',
  },
  {
    id: 'first-form',
    stage: 'sell',
    category: 'Sell or sign up',
    title: 'Make your first form',
    help: 'A contact or sign-up form lets visitors reach you.',
    href: adminCollectionPath('forms', ''),
    feature: 'forms',
  },
  {
    id: 'first-tier',
    stage: 'sell',
    category: 'Sell or sign up',
    title: 'Add your first membership',
    help: 'Make a membership level people can join.',
    href: adminCollectionPath('membership-tiers', ''),
    feature: 'members',
  },
  {
    id: 'test-order',
    stage: 'sell',
    category: 'Sell or sign up',
    title: 'Place a test order',
    help: 'Buy something from your own shop to check that checkout and emails work.',
    href: adminCollectionPath('orders', ''),
    feature: 'ecommerce',
  },

  // Stage: run
  {
    id: 'automations',
    stage: 'run',
    category: 'Run itself',
    title: 'Turn on three automations',
    help: 'Let the site do routine jobs for you, such as reminders and approvals.',
    href: '/settings/automations',
  },
  {
    id: 'backups-enabled',
    stage: 'run',
    category: 'Security',
    title: 'Turn on backups',
    help: 'Enable automatic backups in Data & System settings.',
    href: '/settings/system#backups',
  },
  {
    id: 'security',
    stage: 'run',
    category: 'Security',
    title: 'Review your security settings',
    help: 'Enable 2FA and review access controls in Security settings.',
    href: '/settings/security',
  },
  {
    id: 'email-provider',
    stage: 'run',
    category: 'Communication',
    title: 'Connect an email provider',
    help: 'Configure your email service for forms and notifications.',
    href: '/settings/marketing#delivery',
  },
  {
    id: 'first-approval',
    stage: 'run',
    category: 'Content',
    title: 'Set up your first approval',
    help: 'Choose who must approve an article or page before it goes live.',
    href: '/settings/automations#approvals',
  },
  {
    id: 'social-login',
    stage: 'run',
    category: 'Connect services',
    title: 'Set up social login (optional)',
    help: 'Let customers sign in with Google, GitHub, Apple, Facebook, Microsoft or Discord. Each one has a step-by-step guide under Security > Social login. Skip it if you do not need it.',
    href: '/settings/security',
  },

  // Stage: grow
  {
    id: 'ab-test',
    stage: 'grow',
    category: 'Grow',
    title: 'Run your first A/B test',
    help: 'Try two versions of a page and keep the one that does better.',
    href: adminCollectionPath('ab-tests', ''),
    feature: 'abTesting',
  },
  {
    id: 'campaign',
    stage: 'grow',
    category: 'Grow',
    title: 'Design your first email',
    help: 'Make an email in the email builder, ready for your customers.',
    href: '/settings/marketing#email-designer',
  },
  {
    id: 'review-requests',
    stage: 'grow',
    category: 'Grow',
    title: 'Ask buyers for reviews',
    help: 'Turn on the email that asks for a review after an order is completed.',
    href: '/settings/content-commerce#shop',
    feature: 'ecommerce',
  },
]
