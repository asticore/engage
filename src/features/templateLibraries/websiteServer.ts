import { fetchCachedText } from '@/features/templateRepos/fetch'
import { cleanRelativePath } from '@/features/templateRepos/manifest'
import { LIMITS, type TemplateFile, type TemplateRepoConfig } from '@/features/templateRepos/types'

import { parseKit, parseSchemes, type Kit, type Scheme } from './website'

/** Reads a website item and the library's colour schemes (best effort: no schemes just means no colour choice). */
export async function loadWebsite(
  config: TemplateRepoConfig,
  file: string,
  token: string | null,
): Promise<{ ok: true; kit: Kit; schemes: Scheme[]; error?: undefined; status?: undefined } | { ok: false; error: string; status: number; kit?: undefined; schemes?: undefined }> {
  const path = cleanRelativePath(file, { strict: true })
  if (!path || !path.endsWith('.json')) return { ok: false, error: 'That website file is not valid.', status: 400 }
  const text = await fetchCachedText(config, path, token, LIMITS.templateBytes, {})
  if (!text.ok) return { ok: false, error: text.error, status: 502 }
  const kit = parseKit(text.value)
  if (!kit.ok) return { ok: false, error: kit.error, status: 422 }
  const styles = await fetchCachedText(config, 'taxonomy/styles.json', token, LIMITS.manifestBytes, {})
  return { ok: true, kit: kit.kit, schemes: styles.ok ? parseSchemes(styles.value) : [] }
}

/** All pages' top-level blocks as one template, so the pictures of every page are saved in one pass. */
export function combinedTemplate(kit: Kit, trees: unknown[][]): TemplateFile {
  return {
    format: 'engage-template',
    schemaVersion: 1,
    kind: 'page',
    tree: trees.flat() as TemplateFile['tree'],
    assets: kit.assets,
    requires: kit.requires,
  }
}
