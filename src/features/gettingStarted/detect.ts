import type { Engine, TypedUser } from '@/engine'
import { loadListPrefs } from '@/admin/list/listPrefs'
import { rawD1 } from '@/features/ecommerce/server/db'
import type { FeatureFlags } from '@/features/registry'
import { policyNeedsReview } from '@/features/privacy/notice/policyReview'

/** What the site's settings say about the setup tasks. Read once, when the tasks are added. */
export type SetupFacts = {
  siteName?: unknown
  logo?: unknown
  customDomain?: unknown
  headerSocials?: unknown
  footerSocials?: unknown
  seoDescription?: unknown
  seoOgImage?: unknown
  ga4MeasurementId?: unknown
  gtmContainerId?: unknown
  metaPixelId?: unknown
  stripeEnabled?: unknown
  posts?: number
  products?: number
  forms?: number
  tiers?: number
  orders?: number
  abTests?: number
  automationsOn?: number
  backupsOn?: boolean
  reviewRequests?: boolean
  policyReviewed?: boolean
}

const filled = (value: unknown): boolean => Array.isArray(value) && value.length > 0

/**
 * The setup tasks the site has already finished. The header and footer templates and the home page are made for
 * every new site, and the email provider and the SEO title pattern have a default, so having them does not count as
 * the owner having done the task.
 */
export function detectDoneIds(facts: SetupFacts): Set<string> {
  const done = new Set<string>()
  if (facts.siteName && facts.logo) done.add('site-name-logo')
  if (filled(facts.headerSocials) || filled(facts.footerSocials)) done.add('social-links')
  if (facts.policyReviewed) done.add('privacy-policy')
  if (facts.seoDescription || facts.seoOgImage) done.add('seo-basics')
  if (facts.ga4MeasurementId || facts.gtmContainerId || facts.metaPixelId) done.add('connect-google')
  if (facts.stripeEnabled) done.add('payments')
  if (facts.customDomain) done.add('custom-domain')
  if (facts.posts) done.add('first-post')
  if (facts.products) done.add('first-product')
  if (facts.forms) done.add('first-form')
  if (facts.tiers) done.add('first-tier')
  if (facts.orders) done.add('test-order')
  if (facts.abTests) done.add('ab-test')
  if ((facts.automationsOn ?? 0) >= 3) done.add('automations')
  if (facts.backupsOn) done.add('backups-enabled')
  if (facts.reviewRequests) done.add('review-requests')
  return done
}

const enabledAutomations = async (): Promise<number> => {
  try {
    const row = await (await rawD1()).prepare('SELECT COUNT(*) AS n FROM eg_automations WHERE enabled = 1').first<{ n: number }>()
    return Number(row?.n ?? 0)
  } catch {
    return 0
  }
}

type Rec = Record<string, unknown>
const group = (doc: Rec | null, key: string): Rec => (doc?.[key] && typeof doc[key] === 'object' ? (doc[key] as Rec) : {})

/** Setup tasks finished before the homepage list existed: found in the settings, or ticked on the old checklist. */
export async function loadDoneIds(engine: Engine, user: TypedUser | null, flags: Partial<FeatureFlags> = {}): Promise<Set<string>> {
  const count = (on: boolean | undefined, slug: string, where?: unknown): Promise<number> =>
    on ? (engine.count({ collection: slug, where, overrideAccess: true } as never) as Promise<{ totalDocs: number }>).then((r) => r.totalDocs).catch((): number => 0) : Promise.resolve(0)
  const published = { _status: { equals: 'published' } }
  const read = (slug: string): Promise<Rec | null> => (engine.findGlobal({ slug, depth: 0 } as never) as Promise<unknown>).then((doc) => doc as Rec | null).catch((): null => null)
  const [site, seo, payment, header, footer, needsReview, prefs, backups, shopExtra, posts, products, forms, tiers, orders, abTests, automationsOn] = await Promise.all([
    read('site-settings'),
    read('seo-settings'),
    read('payment-settings'),
    read('header'),
    read('footer'),
    policyNeedsReview(engine),
    user ? loadListPrefs(engine, user, 'getting-started').catch((): null => null) : null,
    flags.backups ? read('backup-settings') : null,
    flags.ecommerce ? read('shop-extra-settings') : null,
    count(flags.blog, 'posts', published),
    count(flags.ecommerce, 'products', published),
    count(flags.forms, 'forms'),
    count(flags.members, 'membership-tiers'),
    count(flags.ecommerce, 'orders'),
    count(flags.abTesting, 'ab-tests'),
    enabledAutomations(),
  ])
  const defaults = group(seo, 'defaults')
  const analytics = group(seo, 'analytics')
  const done = detectDoneIds({
    siteName: site?.siteName,
    logo: site?.logo,
    customDomain: site?.customDomain,
    headerSocials: header?.socials,
    footerSocials: footer?.socials,
    seoDescription: defaults.metaDescription,
    seoOgImage: defaults.defaultOgImage,
    ga4MeasurementId: analytics.ga4MeasurementId,
    gtmContainerId: analytics.gtmContainerId,
    metaPixelId: analytics.metaPixelId,
    stripeEnabled: group(payment, 'stripe').enabled === true,
    policyReviewed: !needsReview,
    posts,
    products,
    forms,
    tiers,
    orders,
    abTests,
    automationsOn,
    backupsOn: group(backups, 'schedule').enabled === true,
    reviewRequests: shopExtra?.reviewRequestEmail === true,
  })
  const ticked = (prefs as { doneIds?: unknown } | null)?.doneIds
  if (Array.isArray(ticked)) for (const id of ticked) if (typeof id === 'string') done.add(id)
  return done
}
