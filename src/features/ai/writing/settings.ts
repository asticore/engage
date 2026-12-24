/**
 * The writing settings an admin edits on Settings > AI, read server side. One read per call site; the
 * shipped phrase list is not stored here, so a release can update it without touching saved edits.
 */

import { getEngine } from '@/lib/engine'

import { brandProfileFrom } from './profile'
import { readSkills, readWritingRules } from './store'
import type { BrandProfile } from './fingerprint'

/** The brand profile for any AI copy task. Falls back to defaults when settings cannot be read. */
export async function readBrandProfile(site: { siteName?: string; tagline?: string } = {}): Promise<BrandProfile> {
  try {
    const engine = await getEngine()
    const g = (await engine.findGlobal({ slug: 'integrations', depth: 0, overrideAccess: true })) as Record<string, unknown> | null
    return brandProfileFrom(site, g, await readWritingRules(), await readSkills())
  } catch {
    return brandProfileFrom(site, null)
  }
}
