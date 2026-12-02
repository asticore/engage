import { MAX_RULES, type DomainRule, type GrantableRole, type RuleValue } from './core'

type Stmt = { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> }; all: <T>() => Promise<{ results: T[] }> }
export type D1 = { prepare: (sql: string) => Stmt }
type Row = Record<string, unknown>

const toRule = (r: Row): DomainRule => ({
  id: Number(r.id),
  domain: String(r.domain ?? ''),
  allowSubdomains: Number(r.allow_subdomains) === 1,
  role: (['viewer', 'editor'].includes(String(r.role)) ? String(r.role) : 'customer') as GrantableRole,
  tierSlug: String(r.tier_slug ?? ''),
  requireApproval: Number(r.require_approval) === 1,
  allowFreeMail: Number(r.allow_free_mail) === 1,
  enabled: Number(r.enabled) === 1,
})

const COLUMNS = 'id, domain, allow_subdomains, role, tier_slug, require_approval, allow_free_mail, enabled'

export async function listRules(d1: D1): Promise<DomainRule[]> {
  const res = await d1.prepare(`SELECT ${COLUMNS} FROM eg_domain_signup ORDER BY id ASC LIMIT ${MAX_RULES + 1}`).all<Row>()
  return res.results.map(toRule)
}

/** Reads never throw: the table is missing until the migration runs, which means no rules and no grants. */
export async function listRulesSafe(d1: D1): Promise<DomainRule[]> {
  try {
    return await listRules(d1)
  } catch {
    return []
  }
}

/** Inserts or replaces the rule for the domain. Rules start switched on. */
export async function saveRule(d1: D1, v: RuleValue, nowIso: string): Promise<void> {
  await d1
    .prepare(
      `INSERT INTO eg_domain_signup (domain, allow_subdomains, role, tier_slug, require_approval, allow_free_mail, enabled, created_at)
       VALUES (?1,?2,?3,?4,?5,?6,1,?7)
       ON CONFLICT(domain) DO UPDATE SET allow_subdomains=?2, role=?3, tier_slug=?4, require_approval=?5, allow_free_mail=?6, enabled=1`,
    )
    .bind(v.domain, v.allowSubdomains ? 1 : 0, v.role, v.tierSlug, v.requireApproval ? 1 : 0, v.allowFreeMail ? 1 : 0, nowIso)
    .run()
}

export async function setEnabled(d1: D1, id: number, enabled: boolean): Promise<void> {
  await d1.prepare('UPDATE eg_domain_signup SET enabled = ?2 WHERE id = ?1').bind(id, enabled ? 1 : 0).run()
}

export async function deleteRule(d1: D1, id: number): Promise<void> {
  await d1.prepare('DELETE FROM eg_domain_signup WHERE id = ?1').bind(id).run()
}
