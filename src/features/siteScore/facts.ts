import type { Engine } from '@/engine'
import { gatherHealthReadings } from '@/features/health/collect'
import { DEFAULT_ADMIN_EMAIL } from '@/features/security/defaultAdmin'
import { getSecuritySettings } from '@/features/security/settings'
import { healthScore } from '@/features/seo/crawl/issues'
import { getFeatureFlags } from '@/utilities/features'

import type { PartFact, ScoreFacts } from './model'

/** Reads the facts behind the site score. Only stored results: nothing here crawls the site or calls another service. */

/** Pages untouched for longer than this count as out of date. */
export const STALE_MONTHS = 6
/** This many broken links cost all the points of the part. */
const BROKEN_LINKS_MAX = 10
/** Google's "good" starts here. */
const GOOD_SPEED = 90
/** Automations switched on that earn all the points. */
export const AUTOMATIONS_WANTED = 3

type Row = Record<string, unknown>

/** A table that is not there belongs to something switched off, so the part does not apply. Any other error is passed on. */
async function rowsOrNull(db: D1Database, query: string, ...args: unknown[]): Promise<Row[] | null> {
  try {
    return (await db.prepare(query).bind(...args).all<Row>()).results ?? []
  } catch (error) {
    if (error instanceof Error && error.message.includes('no such table')) return null
    throw error
  }
}

const part = (share: number, count: number, path: string): PartFact => ({ share: Math.min(1, Math.max(0, share)), count, path })

/** The newest finished site audit, as the SEO part and the broken links part. */
async function crawlFacts(db: D1Database): Promise<{ seo: PartFact; links: PartFact }> {
  const runs = await rowsOrNull(db, "SELECT id FROM eg_seo_crawl_runs WHERE status = 'done' ORDER BY id DESC LIMIT 1")
  if (!runs) return { seo: null, links: null }
  if (!runs[0]) return { seo: 'unchecked', links: 'unchecked' }
  const pages = (await rowsOrNull(db, 'SELECT issues, broken_links FROM eg_seo_crawl_pages WHERE run_id = ?1 AND status_code IS NOT NULL', runs[0].id)) ?? []
  // Broken links have a part of their own, so they do not cost SEO points as well.
  const issues = pages.map((page) => (JSON.parse(String(page.issues || '[]')) as string[]).filter((id) => id !== 'broken-internal-links'))
  const withProblems = issues.filter((ids) => {
    const { errors, warnings } = healthScore([ids])
    return errors + warnings > 0
  }).length
  const broken = pages.reduce((sum, page) => sum + Number(page.broken_links ?? 0), 0)
  return {
    seo: withProblems === 0 ? part(1, 0, '/seo') : part(Math.min(0.99, healthScore(issues).score / 100), withProblems, '/seo'),
    links: part(1 - broken / BROKEN_LINKS_MAX, broken, '/seo'),
  }
}

/** The newest mobile test of each page. */
async function speedFact(db: D1Database): Promise<PartFact> {
  const rows = await rowsOrNull(
    db,
    "SELECT performance FROM eg_pagespeed_results WHERE id IN (SELECT MAX(id) FROM eg_pagespeed_results WHERE strategy = 'mobile' AND performance IS NOT NULL GROUP BY collection, doc_id)",
  )
  if (!rows) return null
  if (rows.length === 0) return 'unchecked'
  const scores = rows.map((row) => Number(row.performance))
  const share = scores.reduce((sum, score) => sum + Math.min(1, score / GOOD_SPEED), 0) / scores.length
  return part(share, scores.filter((score) => score < GOOD_SPEED).length, '/settings/site#speed')
}

/** Three checks: the start login is gone, every admin has a second step or a passkey, and requests are rate limited. */
async function securityFact(engine: Engine, db: D1Database): Promise<PartFact> {
  const admins = "FROM eg_users u WHERE EXISTS (SELECT 1 FROM eg_users_roles r WHERE r.parent_id = u.id AND r.value = 'admin')"
  const [starts, unprotected, settings] = await Promise.all([
    rowsOrNull(db, `SELECT u.id ${admins} AND lower(u.email) = ?1`, DEFAULT_ADMIN_EMAIL),
    rowsOrNull(db, `SELECT u.id ${admins} AND COALESCE(u.two_factor_enabled, 0) = 0 AND NOT EXISTS (SELECT 1 FROM eg_passkeys p WHERE p.user_id = u.id)`),
    getSecuritySettings(engine as never),
  ])
  const failing = [
    ...(starts?.length ? ['/content/users'] : []),
    ...(unprotected?.length ? ['/content/users'] : []),
    ...(settings.rateLimiting.enabled ? [] : ['/settings/security']),
  ]
  return part(1 - failing.length / 3, failing.length, failing[0] ?? '/settings/security')
}

async function healthFact(engine: Engine, db: D1Database, now: Date): Promise<PartFact> {
  const { warnings } = await gatherHealthReadings(engine, db, now)
  const cost = warnings.reduce((sum, warning) => sum + (warning.level === 'bad' ? 0.5 : 0.25), 0)
  return part(1 - cost, warnings.length, '/site-health')
}

async function altFact(db: D1Database): Promise<PartFact> {
  const [row] = (await rowsOrNull(db, "SELECT COUNT(*) AS total, SUM(TRIM(COALESCE(alt, '')) = '') AS missing FROM eg_media WHERE mime_type LIKE 'image/%'")) ?? []
  const total = Number(row?.total ?? 0)
  const missing = Number(row?.missing ?? 0)
  return total === 0 ? null : part(1 - missing / total, missing, '/content/media')
}

async function freshnessFact(engine: Engine, now: Date): Promise<PartFact> {
  const since = new Date(now)
  since.setUTCMonth(since.getUTCMonth() - STALE_MONTHS)
  const live = [{ _status: { equals: 'published' } }, { trashedAt: { exists: false } }]
  const count = async (extra: object[]): Promise<number> =>
    (await engine.count({ collection: 'pages', where: { and: [...live, ...extra] } as never, overrideAccess: true })).totalDocs
  const [total, stale] = await Promise.all([count([]), count([{ updatedAt: { less_than: since.toISOString() } }])])
  return total === 0 ? null : part(1 - stale / total, stale, '/content/pages?sort=updatedAt')
}

async function automationsFact(db: D1Database): Promise<PartFact> {
  const [row] = (await rowsOrNull(db, 'SELECT COUNT(*) AS n FROM eg_automations WHERE enabled = 1')) ?? []
  if (!row) return null
  const missing = Math.max(0, AUTOMATIONS_WANTED - Number(row.n))
  return part(1 - missing / AUTOMATIONS_WANTED, missing, '/automations')
}

/** Throws when a fact cannot be read, so a passing database error never changes the saved score. */
export async function gatherScoreFacts(engine: Engine, db: D1Database, now: Date): Promise<ScoreFacts> {
  const flags = await getFeatureFlags()
  const [crawl, speed, security, health, alt, freshness, automations] = await Promise.all([
    flags.seo ? crawlFacts(db) : { seo: null, links: null },
    flags.speed ? speedFact(db) : null,
    securityFact(engine, db),
    healthFact(engine, db, now),
    altFact(db),
    freshnessFact(engine, now),
    automationsFact(db),
  ])
  return { ...crawl, speed, security, health, alt, freshness, automations }
}
