/** The built-in checks behind the report and safety recipes. Each answers with a task to give the owner, or nothing. */

import { recordSaved } from '@/features/timeSaved/store'
import type { SiteCheck } from './model'
import type { D1 } from './store'

export type Finding = { title: string; details: string; href: string }

/** Most pictures described in one run. Each one is a paid model call. */
const MAX_PICTURES = 10
export const FAILED_SIGNINS_ALERT = 10
const DAY = 86_400_000

const rows = async <T = Record<string, unknown>>(d1: D1, sql: string, ...args: unknown[]): Promise<T[]> => (await d1.prepare(sql).bind(...args).all<T>()).results
const count = async (d1: D1, sql: string, ...args: unknown[]): Promise<number> => Number((await rows<{ n: number }>(d1, sql, ...args))[0]?.n ?? 0)
const list = (items: Record<string, unknown>[], field: string): string => items.map((r) => `- ${String(r[field] ?? '')}`).join('\n')
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`

export async function runSiteCheck(engine: unknown, d1: D1, check: SiteCheck, now: Date): Promise<Finding | null> {
  const ago = (days: number): string => new Date(now.getTime() - days * DAY).toISOString()
  switch (check) {
    case 'content_report': {
      const changed: string[] = []
      for (const [table, one] of [['eg_pages', 'page'], ['eg_posts', 'post']] as const) {
        // The blog may never have been switched on, so its table may be missing.
        const n = await count(d1, `SELECT COUNT(*) AS n FROM ${table} WHERE _status = 'published' AND updated_at >= ?1`, ago(7)).catch((): number => 0)
        changed.push(plural(n, one))
      }
      return { title: 'Your week in content', details: `Published or updated in the last 7 days: ${changed.join(' and ')}.`, href: '' }
    }
    case 'backup': {
      const good = await count(d1, "SELECT COUNT(*) AS n FROM eg_backups WHERE status NOT IN ('running', 'failed') AND started_at >= ?1", ago(7)).catch((): number => 0)
      return good > 0 ? null : { title: 'No good backup in the last 7 days', details: 'Take a backup, or switch on scheduled backups.', href: '/settings/backups' }
    }
    case 'failed_signins': {
      const n = await count(d1, "SELECT COUNT(*) AS n FROM eg_audit_log WHERE action = 'login.failed' AND created_at >= ?1", ago(1))
      return n < FAILED_SIGNINS_ALERT ? null : { title: `${n} failed sign-ins in the last day`, details: 'Check the audit log for addresses you do not know.', href: '/settings/security' }
    }
    case 'broken_links': {
      const found = await rows(d1, "SELECT path FROM eg_seo_crawl_pages WHERE broken_links > 0 AND run_id = (SELECT MAX(id) FROM eg_seo_crawl_runs WHERE status = 'done') ORDER BY path LIMIT 20").catch((): Record<string, unknown>[] => [])
      return found.length === 0 ? null : { title: `Broken links on ${plural(found.length, 'page')}`, details: list(found, 'path'), href: '' }
    }
    case 'seo_titles': {
      const found = await rows(d1, "SELECT title FROM eg_pages WHERE _status = 'published' AND COALESCE(seo_meta_title, '') = '' ORDER BY updated_at DESC LIMIT 20")
      return found.length === 0 ? null : { title: `${plural(found.length, 'page')} with no search title`, details: list(found, 'title'), href: '' }
    }
    case 'stale_content': {
      const found = await rows(d1, "SELECT title FROM eg_pages WHERE _status = 'published' AND updated_at < ?1 ORDER BY updated_at LIMIT 20", ago(182))
      return found.length === 0 ? null : { title: `${plural(found.length, 'page')} not updated for six months`, details: list(found, 'title'), href: '' }
    }
    case 'alt_text':
      return describePictures(engine, d1)
    case 'draft_copy':
      return draftDescriptions(engine, d1)
  }
}

/** Writes alt text for pictures that have none. A task is made only when it cannot. */
async function describePictures(engine: unknown, d1: D1): Promise<Finding | null> {
  const missing = await rows<{ id: number }>(d1, "SELECT id FROM eg_media WHERE COALESCE(alt, '') = '' AND mime_type IN ('image/jpeg', 'image/png', 'image/webp') ORDER BY id DESC LIMIT ?1", MAX_PICTURES)
  if (missing.length === 0) return null
  const [{ generateAltText }, { AI_MODELS, AI_PROVIDERS }, { readAiKey, readBuilderSettings }, { estimateTokensFromChars, readUsageSummary, recordUsage }, { readMediaObject }, { cleanAltText }, { loadMedia, mediaUpdater }] = await Promise.all([
    import('@/features/ai/altText'),
    import('@/features/ai/models'),
    import('@/features/ai/keys'),
    import('@/features/ai/builderUsage'),
    import('@/localapi/storage'),
    import('@/features/media/library'),
    import('@/features/media/store'),
  ])
  const cannot = (details: string): Finding => ({ title: 'Some pictures have no description', details, href: '' })
  let provider: (typeof AI_PROVIDERS)[number] | undefined
  let apiKey = ''
  for (const candidate of AI_PROVIDERS) {
    const key = await readAiKey(candidate).catch((): null => null)
    if (key) {
      provider = candidate
      apiKey = key
      break
    }
  }
  if (!provider) return cannot('Add an AI key under Integrations and they will be written for you.')
  const shared = await readBuilderSettings().catch((): null => null)
  if ((await readUsageSummary(shared?.capUsd ?? 0)).capReached) return cannot('The monthly AI spend cap has been reached.')
  const update = mediaUpdater(engine as never)
  let failed = 0
  for (const { id } of missing) {
    try {
      const doc = await loadMedia(engine as never, id)
      const stored = doc?.filename && doc.mimeType ? await readMediaObject(doc.filename) : null
      if (!doc?.mimeType || !stored) continue
      const reply = await generateAltText(provider, { data: stored.data, mimeType: doc.mimeType }, apiKey)
      await recordUsage({ userId: null, provider, model: AI_MODELS[provider], mode: 'assistant', inputTokens: estimateTokensFromChars(1500), outputTokens: estimateTokensFromChars(reply.length), ok: true, estimated: true })
      const alt = cleanAltText(reply)
      if (alt) {
        await update(id, { alt })
        await recordSaved(d1, 'alt_text')
      }
    } catch {
      failed += 1
    }
  }
  return failed > 0 ? cannot(`${plural(failed, 'picture')} could not be described. Check the AI key under Integrations.`) : null
}

/** Most descriptions drafted in one run. Each one is a paid model call. */
const MAX_DESCRIPTIONS = 10

/** Fills empty search descriptions and product summaries. Anything with unpublished changes is left alone. */
async function draftDescriptions(engine: unknown, d1: D1): Promise<Finding | null> {
  const targets = [
    { collection: 'pages', table: 'eg_pages', column: 'seo_meta_description', kind: 'seoDescription' },
    { collection: 'posts', table: 'eg_posts', column: 'seo_meta_description', kind: 'seoDescription' },
    { collection: 'products', table: 'eg_products', column: 'short_description', kind: 'shortDescription' },
  ] as const
  const [{ draftField }, { draftContext }] = await Promise.all([import('@/features/ai/writing/fieldDraft'), import('@/features/ai/writing/fieldPrompt')])
  const api = engine as {
    findByID: (args: Record<string, unknown>) => Promise<Record<string, unknown>>
    update: (args: Record<string, unknown>) => Promise<unknown>
  }
  const cannot = (details: string): Finding => ({ title: 'Some descriptions are still missing', details, href: '' })
  let left = MAX_DESCRIPTIONS
  let failed = 0
  for (const { collection, table, column, kind } of targets) {
    if (left <= 0) break
    // A section that was never switched on has no table.
    const missing = await rows<{ id: number }>(d1, `SELECT id FROM ${table} WHERE _status = 'published' AND COALESCE(${column}, '') = '' ORDER BY updated_at DESC LIMIT ?1`, left).catch((): { id: number }[] => [])
    for (const { id } of missing) {
      left -= 1
      try {
        const latest = await api.findByID({ collection, id, depth: 0, draft: true, overrideAccess: true })
        if (latest._status === 'draft') continue
        const notes = draftContext(latest)
        if (!notes) continue
        const result = await draftField(kind, notes, null)
        if (result.ok === false) return cannot(result.error)
        const data = kind === 'seoDescription' ? { seo: { ...(latest.seo as Record<string, unknown> | undefined), metaDescription: result.text } } : { shortDescription: result.text }
        await api.update({ collection, id, data, overrideAccess: true })
      } catch {
        failed += 1
      }
    }
  }
  return failed > 0 ? cannot(`${plural(failed, 'item')} could not be saved with a description.`) : null
}
