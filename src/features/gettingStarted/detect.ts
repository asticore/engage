import type { Engine, TypedUser } from '@/engine'
import { loadListPrefs } from '@/admin/list/listPrefs'
import { policyNeedsReview } from '@/features/privacy/notice/policyReview'

/** What the site's settings say about the setup tasks. Read once, when the tasks are added. */
export type SetupFacts = {
  siteName?: unknown
  logo?: unknown
  customDomain?: unknown
  headerSocials?: unknown
  footerSocials?: unknown
  seoTitleTemplate?: unknown
  seoDescription?: unknown
  seoOgImage?: unknown
  ga4MeasurementId?: unknown
  gtmContainerId?: unknown
  metaPixelId?: unknown
  emailProvider?: unknown
  stripeEnabled?: unknown
  policyReviewed?: boolean
}

const filled = (value: unknown): boolean => Array.isArray(value) && value.length > 0

/**
 * The setup tasks the site has already finished. The header and footer templates and the home page are made for
 * every new site, so having them does not count as the owner having done the task.
 */
export function detectDoneIds(facts: SetupFacts): Set<string> {
  const done = new Set<string>()
  if (facts.siteName && facts.logo) done.add('site-name-logo')
  if (filled(facts.headerSocials) || filled(facts.footerSocials)) done.add('social-links')
  if (facts.policyReviewed) done.add('privacy-policy')
  if (facts.seoTitleTemplate || facts.seoDescription || facts.seoOgImage) done.add('seo-basics')
  if (facts.ga4MeasurementId || facts.gtmContainerId || facts.metaPixelId) done.add('connect-google')
  if (facts.emailProvider) done.add('email-provider')
  if (facts.stripeEnabled) done.add('payments')
  if (facts.customDomain) done.add('custom-domain')
  return done
}

type Rec = Record<string, unknown>
const group = (doc: Rec | null, key: string): Rec => (doc?.[key] && typeof doc[key] === 'object' ? (doc[key] as Rec) : {})

/** Setup tasks finished before the homepage list existed: found in the settings, or ticked on the old checklist. */
export async function loadDoneIds(engine: Engine, user: TypedUser | null): Promise<Set<string>> {
  const read = (slug: string): Promise<Rec | null> => (engine.findGlobal({ slug, depth: 0 } as never) as Promise<unknown>).then((doc) => doc as Rec | null).catch((): null => null)
  const [site, seo, email, payment, header, footer, needsReview, prefs] = await Promise.all([
    read('site-settings'),
    read('seo-settings'),
    read('email-settings'),
    read('payment-settings'),
    read('header'),
    read('footer'),
    policyNeedsReview(engine),
    user ? loadListPrefs(engine, user, 'getting-started').catch((): null => null) : null,
  ])
  const defaults = group(seo, 'defaults')
  const analytics = group(seo, 'analytics')
  const done = detectDoneIds({
    siteName: site?.siteName,
    logo: site?.logo,
    customDomain: site?.customDomain,
    headerSocials: header?.socials,
    footerSocials: footer?.socials,
    seoTitleTemplate: defaults.titleTemplate,
    seoDescription: defaults.metaDescription,
    seoOgImage: defaults.defaultOgImage,
    ga4MeasurementId: analytics.ga4MeasurementId,
    gtmContainerId: analytics.gtmContainerId,
    metaPixelId: analytics.metaPixelId,
    emailProvider: email?.provider,
    stripeEnabled: group(payment, 'stripe').enabled === true,
    policyReviewed: !needsReview,
  })
  const ticked = (prefs as { doneIds?: unknown } | null)?.doneIds
  if (Array.isArray(ticked)) for (const id of ticked) if (typeof id === 'string') done.add(id)
  return done
}
