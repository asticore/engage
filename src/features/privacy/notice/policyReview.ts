import type { Engine } from '@/engine'

/**
 * Whether the starter privacy policy was read and changed. The homepage setup task "Check your privacy policy and
 * cookie notice" is added already complete on a site whose linked policy page was changed after it was created.
 * A page that was only seeded, or one that is not linked from Site pages, leaves the task open.
 */

/** A change this many milliseconds after creation counts as a real edit (saving a page the moment it is made does not). */
export const POLICY_EDIT_GRACE_MS = 60 * 1000

export type PolicyPageTimes = { createdAt?: string | null; updatedAt?: string | null } | null

/** Pure rule: true unless the policy page was edited after it was created. */
export function policyPageEdited(page: PolicyPageTimes): boolean {
  if (!page?.createdAt || !page.updatedAt) return false
  const created = Date.parse(page.createdAt)
  const updated = Date.parse(page.updatedAt)
  if (!Number.isFinite(created) || !Number.isFinite(updated)) return false
  return updated - created > POLICY_EDIT_GRACE_MS
}

/** Reads the linked privacy policy page (Site pages > Privacy policy page). Any failure reads as "not linked". */
export async function loadPolicyPageTimes(engine: Engine): Promise<PolicyPageTimes> {
  try {
    const pages = (await engine.findGlobal({ slug: 'site-pages', depth: 0 })) as { privacyPolicyPage?: unknown } | null
    const raw = pages?.privacyPolicyPage
    const id = raw && typeof raw === 'object' ? (raw as { id?: unknown }).id : raw
    if (id === null || id === undefined || id === '') return null
    const page = (await engine.findByID({ collection: 'pages', id: id as number, depth: 0, overrideAccess: true } as never)) as {
      createdAt?: string
      updatedAt?: string
    } | null
    return page ? { createdAt: page.createdAt ?? null, updatedAt: page.updatedAt ?? null } : null
  } catch {
    return null
  }
}

/** Whether the policy still needs a look. */
export async function policyNeedsReview(engine: Engine): Promise<boolean> {
  return !policyPageEdited(await loadPolicyPageTimes(engine))
}
