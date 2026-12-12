/**
 * Bulk membership tools: parse a CSV of members, plan the import, and filter and sort the membership list.
 * Pure (no database), so the route and the unit tests share it. Accounts are matched by email and are never created
 * here: a row for an email with no account is skipped and says so.
 */

export const MAX_IMPORT_ROWS = 500
export const MAX_BULK_MEMBERSHIPS = 200

export const MEMBERSHIP_STATUSES = ['pending', 'trialing', 'active', 'past-due', 'cancelled', 'expired'] as const
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number]

export const isStatus = (value: unknown): value is MembershipStatus => typeof value === 'string' && (MEMBERSHIP_STATUSES as readonly string[]).includes(value)

export type CsvRow = { line: number; email: string; tier: string; status: string; startedAt: string; renewsAt: string }

/** Splits CSV text into rows of cells. Handles quoted cells, doubled quotes and CRLF. */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some((c) => c.trim() !== '')) rows.push(row)
  return rows
}

const HEADER_ALIASES: Record<string, keyof Omit<CsvRow, 'line'>> = {
  email: 'email', 'email address': 'email', member: 'email',
  tier: 'tier', level: 'tier', 'membership tier': 'tier', 'membership level': 'tier',
  status: 'status',
  started: 'startedAt', 'started at': 'startedAt', start: 'startedAt', 'start date': 'startedAt', joined: 'startedAt',
  renews: 'renewsAt', 'renews at': 'renewsAt', expires: 'renewsAt', expiry: 'renewsAt', 'expiry date': 'renewsAt', 'renewal date': 'renewsAt',
}

/** Reads a CSV with a header row. The email column is required. */
export function parseMemberCsv(text: string): { ok: true; rows: CsvRow[] } | { ok: false; error: string } {
  const cells = splitCsv(text)
  if (cells.length < 2) return { ok: false, error: 'The file needs a header row and at least one member.' }
  const map = cells[0].map((h) => HEADER_ALIASES[h.trim().toLowerCase()] ?? null)
  if (!map.includes('email')) return { ok: false, error: 'The header row needs an "email" column. Other columns: tier, status, started, renews.' }
  if (cells.length - 1 > MAX_IMPORT_ROWS) return { ok: false, error: `Import at most ${MAX_IMPORT_ROWS} rows at a time.` }
  const rows: CsvRow[] = cells.slice(1).map((r, i) => {
    const row: CsvRow = { line: i + 2, email: '', tier: '', status: '', startedAt: '', renewsAt: '' }
    r.forEach((value, col) => {
      const key = map[col]
      if (key) row[key] = value.trim()
    })
    row.email = row.email.toLowerCase()
    return row
  })
  return { ok: true, rows }
}

export type TierLite = { id: number; slug: string; name: string }
export type ExistingMembership = { id: number; userId: number; tierId: number }

export type PlanRow = {
  line: number
  email: string
  action: 'create' | 'update' | 'skip'
  message: string
  userId?: number
  tierId?: number
  membershipId?: number
  status?: MembershipStatus
  startedAt?: string
  renewsAt?: string
}

const toIso = (value: string): string | null => {
  if (!value) return null
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** Matches each row to an account and a tier, and says what will happen. `defaultTier` fills a blank tier cell. */
export function planImport(
  rows: CsvRow[],
  tiers: TierLite[],
  usersByEmail: Map<string, number>,
  existing: ExistingMembership[],
  defaultTier?: string,
): PlanRow[] {
  const tierBy = (value: string): TierLite | undefined => {
    const v = value.trim().toLowerCase()
    return tiers.find((t) => t.slug.toLowerCase() === v || t.name.trim().toLowerCase() === v)
  }
  const seen = new Set<string>()
  return rows.map((r): PlanRow => {
    const skip = (message: string): PlanRow => ({ line: r.line, email: r.email, action: 'skip', message })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return skip('Not a valid email address.')
    const userId = usersByEmail.get(r.email)
    if (!userId) return skip('No account with this email. Ask them to register first.')
    const tier = tierBy(r.tier || defaultTier || '')
    if (!tier) return skip(r.tier ? `Unknown tier "${r.tier}".` : 'No tier given.')
    const statusRaw = (r.status || 'active').toLowerCase().replace(/\s+/g, '-')
    if (!isStatus(statusRaw)) return skip(`Unknown status "${r.status}".`)
    const startedAt = toIso(r.startedAt)
    const renewsAt = toIso(r.renewsAt)
    if (r.startedAt && !startedAt) return skip('The started date is not valid.')
    if (r.renewsAt && !renewsAt) return skip('The renews date is not valid.')
    const key = `${userId}:${tier.id}`
    if (seen.has(key)) return skip('This member and tier appear earlier in the file.')
    seen.add(key)
    const have = existing.find((m) => m.userId === userId && m.tierId === tier.id)
    return {
      line: r.line,
      email: r.email,
      action: have ? 'update' : 'create',
      message: have ? `Update the existing ${tier.name} membership.` : `Add to ${tier.name}.`,
      userId,
      tierId: tier.id,
      membershipId: have?.id,
      status: statusRaw,
      ...(startedAt ? { startedAt } : {}),
      ...(renewsAt ? { renewsAt } : {}),
    }
  })
}

export type ListRow = { id: number; email: string; name: string; tierId: number; tier: string; status: string; startedAt: string | null; renewsAt: string | null }

export const SORT_KEYS = ['email', 'name', 'tier', 'status', 'startedAt', 'renewsAt'] as const
export type SortKey = (typeof SORT_KEYS)[number]

export type ListQuery = { q?: string; tier?: number; status?: string; sort?: SortKey; dir?: 'asc' | 'desc' }

/** Filters by search text (email or name), tier and status, then sorts. Blank dates sort last in either direction. */
export function filterSortMembers(rows: ListRow[], query: ListQuery): ListRow[] {
  const q = (query.q ?? '').trim().toLowerCase()
  const out = rows.filter((r) => {
    if (query.tier && r.tierId !== query.tier) return false
    if (query.status && r.status !== query.status) return false
    return !q || r.email.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)
  })
  const key: SortKey = query.sort && (SORT_KEYS as readonly string[]).includes(query.sort) ? query.sort : 'email'
  const sign = query.dir === 'desc' ? -1 : 1
  return out.sort((a, b) => {
    const x = a[key] ?? ''
    const y = b[key] ?? ''
    if (x === '' && y !== '') return 1
    if (y === '' && x !== '') return -1
    return String(x).localeCompare(String(y), undefined, { sensitivity: 'base' }) * sign
  })
}
