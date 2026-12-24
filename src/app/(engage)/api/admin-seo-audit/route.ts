import { NextResponse } from 'next/server'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { bulkPermissions } from '@/features/editScreens/authors'
import { AUDIT_COLLECTIONS, summariseAuditRows, type AuditCollection } from '@/features/seo/audit'
import { loadAuditRows, type AuditFindEngine } from '@/features/seo/auditLoader'
import { parseSeoEdits, seoEditData, type SeoEditRow } from '@/features/seo/auditEdits'
import { currentSiteStatus } from '@/features/site/visibility'
import { award, type Award } from '@/features/rewards/award'
import { noteSiteFacts } from '@/features/rewards/badgeStore'

export const dynamic = 'force-dynamic'

/** Gathers the inputs for the site-wide checks. A failed read leaves that light out rather than the whole audit. */
async function loadSitewideChecks(titles: string[]) {
  const [{ buildRobotsTxt }, { buildSitemapEntries }, { getSeoContext }, { buildSitewideChecks }] = await Promise.all([
    import('@/features/seo/robots'), import('@/features/seo/sitemap'), import('@/features/seo/settings'), import('@/features/seo/sitewideChecks'),
  ])
  const context = await getSeoContext().catch((): null => null)
  const robotsText = await buildRobotsTxt().catch((): null => null)
  const entries = await buildSitemapEntries().catch((): null => null)
  return buildSitewideChecks({
    baseUrl: context?.baseUrl ?? '',
    robotsText,
    sitemapEnabled: context?.settings?.sitemap?.enabled !== false,
    sitemapCount: entries ? entries.length : null,
    titles,
  })
}

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * GET /api/admin-seo-audit
 * Returns { rows, summary } for every published page, post, product and event
 * the signed-in user may read. Admin only (or a role that can read the place).
 */
export async function GET(): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!hasAdminPanelAccess(context.user)) return json({ error: 'Unauthorised' }, 401)

    const can = context.can as unknown as (resource: string, action: string) => boolean
    const allowed: AuditCollection[] = AUDIT_COLLECTIONS.filter((collection) => context.isAdmin || can(collection, 'read'))
    if (allowed.length === 0) return json({ error: 'Unauthorised' }, 401)

    const rows = await loadAuditRows(context.engine as unknown as AuditFindEngine, allowed)
    // Site-wide lights are for admins; a role that only reads some places gets the rows alone.
    const sitewide = context.isAdmin ? await loadSitewideChecks(rows.map((row) => row.metaTitle || row.title)) : []
    // The static page shows the "hidden from search engines" notice the server page used to draw itself.
    const status = await currentSiteStatus().catch((): null => null)
    const siteStatus = status ? { hidden: status.hidden, summary: status.summary } : null
    if (context.isAdmin) {
      // Pages kept out of search on purpose do not count for the SEO badge.
      const inSearch = rows.filter((row) => !row.noIndex)
      noteSiteFacts(context.user, { seoGood: inSearch.filter((row) => row.seoScore === 'good').length, seoTotal: inSearch.length })
    }
    return json({ rows, summary: summariseAuditRows(rows), sitewide, siteStatus })
  } catch (error) {
    console.error('admin-seo-audit GET error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}

/**
 * POST /api/admin-seo-audit
 *   { rows: [{ collection, id, metaTitle?, metaDescription? }] }   (at most 100 rows)
 * Saves the SEO title and meta description of each row in one request. Each row
 * is read and written as the signed-in user with access rules on, so a row the
 * user may not change fails on its own and the others still save. Answers
 * `{ results: [{ collection, id, ok, error? }] }`.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!hasAdminPanelAccess(context.user)) return json({ error: 'Unauthorised' }, 401)

    const parsed = parseSeoEdits(await request.json().catch((): null => null))
    if ('error' in parsed) return json({ error: parsed.error }, 400)

    const engine = context.engine as unknown as {
      findByID(args: Record<string, unknown>): Promise<Record<string, unknown> | null>
      update(args: Record<string, unknown>): Promise<unknown>
    }
    const results: { collection: string; id: number | string; ok: boolean; error?: string }[] = []
    const fixes: Award[] = []
    for (const row of parsed.rows as SeoEditRow[]) {
      const permissions = bulkPermissions(context as never, row.collection)
      if (!permissions.update) {
        results.push({ collection: row.collection, id: row.id, ok: false, error: 'You cannot edit this.' })
        continue
      }
      try {
        const current = await engine.findByID({ collection: row.collection, id: row.id, depth: 0, user: context.user, overrideAccess: false })
        if (!current || current.trashedAt) {
          results.push({ collection: row.collection, id: row.id, ok: false, error: 'Not found or not yours to change.' })
          continue
        }
        const seo = (current.seo ?? {}) as Record<string, unknown>
        const blankBefore = (was: unknown, now: string | undefined): boolean => !String(was ?? '').trim() && Boolean(now)
        await engine.update({ collection: row.collection, id: row.id, data: seoEditData(current, row), user: context.user, overrideAccess: false })
        if (blankBefore(seo.metaTitle, row.metaTitle) || blankBefore(seo.metaDescription, row.metaDescription)) fixes.push({ action: 'seo.fix', itemId: `${row.collection}:${row.id}` })
        results.push({ collection: row.collection, id: row.id, ok: true })
      } catch (error) {
        results.push({ collection: row.collection, id: row.id, ok: false, error: error instanceof Error ? error.message : 'Could not save.' })
      }
    }
    award(context.user, ...fixes)
    return json({ results })
  } catch (error) {
    console.error('admin-seo-audit POST error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}
