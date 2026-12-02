/**
 * Task 57: people whose verified email is on a listed domain get a set role without an invite.
 *
 * Pure rules only (no database, no network) so every security decision is unit tested.
 * Hard limits that no setting can change:
 *  - the admin role is never granted by domain, and neither is any role outside GRANTABLE_ROLES;
 *  - nothing is granted until the address is verified (the caller passes the verified flag);
 *  - an account that already holds a staff role is never touched;
 *  - free-mail domains (gmail.com and the like) are refused unless the owner ticked the explicit box.
 */

export const GRANTABLE_ROLES = ['customer', 'viewer', 'editor'] as const
export type GrantableRole = (typeof GRANTABLE_ROLES)[number]

export const MAX_RULES = 100

export type DomainRule = {
  id: number
  domain: string
  allowSubdomains: boolean
  role: GrantableRole
  /** Membership tier slug, used only with the customer role. Empty means no membership is created. */
  tierSlug: string
  /** Hold the grant for an admin instead of applying it. Held grants are recorded in the audit log. */
  requireApproval: boolean
  allowFreeMail: boolean
  enabled: boolean
}

export const FREE_MAIL_DOMAINS: ReadonlySet<string> = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'hotmail.com', 'hotmail.co.uk', 'outlook.com', 'live.com', 'msn.com',
  'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'gmx.net', 'mail.com', 'zoho.com', 'yandex.com', 'qq.com', '163.com', 'fastmail.com',
])

const DOMAIN_PATTERN = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

/** Lower-cases and strips a leading "@" or "*.". Returns null when it is not a plain domain name. */
export const normaliseRuleDomain = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null
  const text = raw.trim().toLowerCase().replace(/^@/, '').replace(/^\*\./, '').replace(/\.$/, '')
  return DOMAIN_PATTERN.test(text) ? text : null
}

export const isFreeMailDomain = (domain: string): boolean => FREE_MAIL_DOMAINS.has(domain)

/** The part after the single "@", lower-cased. Null for anything that is not one plain address. */
export const domainOfEmail = (email: unknown): string | null => {
  if (typeof email !== 'string') return null
  const text = email.trim().toLowerCase()
  if (/\s/.test(text)) return null
  const parts = text.split('@')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null
  return DOMAIN_PATTERN.test(parts[1]) ? parts[1] : null
}

export type RuleInput = { domain?: unknown; allowSubdomains?: unknown; role?: unknown; tierSlug?: unknown; requireApproval?: unknown; allowFreeMail?: unknown }
export type RuleValue = Omit<DomainRule, 'id' | 'enabled'>
export type RuleCheck = { ok: true; value: RuleValue; warning?: string } | { ok: false; error: string }

export const validateRuleInput = (raw: RuleInput): RuleCheck => {
  const domain = normaliseRuleDomain(raw.domain)
  if (!domain) return { ok: false, error: 'Enter a domain such as company.com.' }
  const role = typeof raw.role === 'string' ? raw.role.trim().toLowerCase() : ''
  if (role === 'admin') return { ok: false, error: 'The admin role can never be given by email domain. Invite admins by hand.' }
  if (!(GRANTABLE_ROLES as readonly string[]).includes(role)) return { ok: false, error: 'Choose customer, viewer or editor.' }
  const allowFreeMail = raw.allowFreeMail === true
  if (isFreeMailDomain(domain) && !allowFreeMail) {
    return { ok: false, error: `${domain} is a public mail service: anyone in the world has an address there. Tick "I know this is a public mail domain" only if you really mean it.` }
  }
  const tierSlug = typeof raw.tierSlug === 'string' ? raw.tierSlug.trim().toLowerCase().slice(0, 80) : ''
  if (tierSlug && !/^[a-z0-9][a-z0-9-]*$/.test(tierSlug)) return { ok: false, error: 'The membership tier must be a slug such as basic.' }
  const value: RuleValue = {
    domain,
    allowSubdomains: raw.allowSubdomains === true,
    role: role as GrantableRole,
    tierSlug: role === 'customer' ? tierSlug : '',
    requireApproval: raw.requireApproval === true,
    allowFreeMail: isFreeMailDomain(domain) && allowFreeMail,
  }
  const warning = value.allowFreeMail ? `${domain} is open to everyone. Use approval so a person reviews each grant.` : undefined
  return { ok: true, value, warning }
}

/** Exact domain, or (opt-in) a true subdomain: "mail.company.com" matches company.com, "evilcompany.com" never does. */
export const domainMatches = (rule: Pick<DomainRule, 'domain' | 'allowSubdomains'>, emailDomain: string): boolean =>
  emailDomain === rule.domain || (rule.allowSubdomains && emailDomain.endsWith(`.${rule.domain}`))

export type GrantInput = {
  email: unknown
  /** True only when the address was just proven by a clicked link. Never pass a guess. */
  emailVerified: boolean
  /** Roles the account holds right now. */
  currentRoles: readonly string[]
}

export type GrantDecision =
  | { action: 'grant'; rule: DomainRule }
  | { action: 'hold'; rule: DomainRule }
  | { action: 'none'; reason: 'unverified' | 'staff-account' | 'no-domain' | 'no-rule' }

/** The most specific rule wins: an exact domain beats a subdomain match, then the longest domain. Ties go to the lower id. */
const rank = (rule: DomainRule, emailDomain: string): number => (rule.domain === emailDomain ? 1000 : 0) + rule.domain.length

export const decideGrant = (input: GrantInput, rules: readonly DomainRule[]): GrantDecision => {
  if (!input.emailVerified) return { action: 'none', reason: 'unverified' }
  // Only plain customer accounts can be raised. Anyone already on staff keeps exactly what an admin gave them.
  if (input.currentRoles.some((r) => r !== 'customer')) return { action: 'none', reason: 'staff-account' }
  const emailDomain = domainOfEmail(input.email)
  if (!emailDomain) return { action: 'none', reason: 'no-domain' }
  const safe = rules
    .filter((r) => r.enabled && (GRANTABLE_ROLES as readonly string[]).includes(r.role) && r.role !== ('admin' as string))
    .filter((r) => domainMatches(r, emailDomain))
    .filter((r) => !isFreeMailDomain(emailDomain) || r.allowFreeMail)
    .sort((a, b) => rank(b, emailDomain) - rank(a, emailDomain) || a.id - b.id)
  const rule = safe[0]
  if (!rule) return { action: 'none', reason: 'no-rule' }
  return rule.requireApproval ? { action: 'hold', rule } : { action: 'grant', rule }
}

/** Roles to store after a grant. A customer-only account keeps customer and gains the new role. */
export const rolesAfterGrant = (current: readonly string[], role: GrantableRole): string[] => {
  const next = new Set<string>(current.filter((r) => r === 'customer'))
  next.add(role)
  return [...next]
}
