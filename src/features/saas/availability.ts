/**
 * Whether a feature that is not built yet is shown as "Coming soon" or left out. The hosted (SaaS) service decides:
 * it sets `ENGAGE_SAAS_FEATURES` to JSON such as {"approvalLeaverCover":"hidden"}. With no value a feature that
 * is not built shows "Coming soon". A self-hosted install never sets it.
 * Pure apart from reading the variable; safe on the server only.
 */

export type ComingSoonFeature = 'approvalLeaverCover'
export type ComingSoonState = 'coming-soon' | 'hidden'

export function comingSoonState(feature: ComingSoonFeature, raw: string | undefined = process.env.ENGAGE_SAAS_FEATURES): ComingSoonState {
  if (!raw) return 'coming-soon'
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return parsed?.[feature] === 'hidden' ? 'hidden' : 'coming-soon'
  } catch {
    return 'coming-soon'
  }
}
