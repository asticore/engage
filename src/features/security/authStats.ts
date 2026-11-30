import { lastDays } from '@/views/dashboard/dashboardData'

/**
 * Sign-in numbers for the dashboard, read from the audit log (`eg_audit_log`). Pure aggregation
 * over rows of (action, created_at), so it is easy to test; `loadAuthStats` does the one read.
 */

export type AuthRow = { action: string; created_at: string; detail?: string | null }
export type AuthStats = {
  days: { day: string; failed: number; success: number }[]
  methods: { id: string; label: string; count: number }[]
  failedTotal: number
  successTotal: number
}

const METHODS: Record<string, string> = {
  'login.success': 'Password',
  'social.login': 'Social',
  'passwordless.login': 'Email link or code',
  'passkey.login': 'Passkey',
}

const PROVIDERS: Record<string, string> = { google: 'Google', github: 'GitHub', apple: 'Apple', discord: 'Discord', microsoft: 'Microsoft', facebook: 'Facebook' }

/** Social sign-ins are split by provider when the audit detail names one ("google: signed in"); other rows stay under plain "Social". */
function methodKey(row: AuthRow): { id: string; label: string } {
  if (row.action === 'social.login') {
    const provider = /^([a-z]+):/.exec(String(row.detail ?? ''))?.[1]
    if (provider && PROVIDERS[provider]) return { id: `social.login:${provider}`, label: `Social: ${PROVIDERS[provider]}` }
  }
  return { id: row.action, label: METHODS[row.action] }
}

export function buildAuthStats(rows: readonly AuthRow[], days: number, now: Date): AuthStats {
  const list = lastDays(days, now)
  const byDay = new Map(list.map((day) => [day, { day, failed: 0, success: 0 }]))
  const methods = new Map<string, number>()
  const labels = new Map<string, string>()
  let failedTotal = 0
  let successTotal = 0
  for (const row of rows) {
    const bucket = byDay.get(String(row.created_at).slice(0, 10))
    if (!bucket) continue
    if (row.action === 'login.failed') {
      bucket.failed += 1
      failedTotal += 1
    } else if (METHODS[row.action]) {
      bucket.success += 1
      successTotal += 1
      const key = methodKey(row)
      labels.set(key.id, key.label)
      methods.set(key.id, (methods.get(key.id) ?? 0) + 1)
    }
  }
  return {
    days: list.map((d) => byDay.get(d)!),
    methods: [...methods].map(([id, count]) => ({ id, label: labels.get(id) ?? id, count })).sort((a, b) => b.count - a.count),
    failedTotal,
    successTotal,
  }
}

type D1Like = { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results?: unknown[] }> } } }

/** The last `days` days of sign-in events. Null when the log cannot be read. */
export async function loadAuthStats(db: D1Like, days: number, now: Date): Promise<AuthStats | null> {
  try {
    const since = `${lastDays(days, now)[0]}T00:00:00.000Z`
    const { results } = await db
      .prepare("SELECT action, created_at, detail FROM `eg_audit_log` WHERE created_at >= ? AND action IN ('login.success','login.failed','social.login','passwordless.login','passkey.login') ORDER BY created_at DESC LIMIT 20000")
      .bind(since)
      .all()
    return buildAuthStats((results ?? []) as AuthRow[], days, now)
  } catch {
    return null
  }
}

export type AccountCounts = { signUps: number; activeSessions: number }

/** New accounts in the last `days` days and sessions that have not expired. Null when the tables cannot be read. */
export async function loadAccountCounts(db: D1Like, days: number, now: Date, until?: string): Promise<AccountCounts | null> {
  try {
    const since = `${lastDays(days, now)[0]}T00:00:00.000Z`
    const count = async (sql: string, value: string): Promise<number> => {
      const { results } = await db.prepare(sql).bind(value, ...(until && sql.includes('created_at') ? [until] : [])).all()
      return Number((results?.[0] as { n?: number } | undefined)?.n ?? 0)
    }
    const [signUps, activeSessions] = await Promise.all([
      count(`SELECT COUNT(*) AS n FROM \`eg_users\` WHERE created_at >= ?${until ? ' AND created_at < ?' : ''}`, since),
      count('SELECT COUNT(*) AS n FROM `eg_users_sessions` WHERE expires_at > ?', now.toISOString()),
    ])
    return { signUps, activeSessions }
  } catch {
    return null
  }
}

export type BotFlagRow = { detail: string | null }
export type BotFlagStats = { total: number; asked: number; refused: number; places: { place: string; count: number }[] }

/** Counts the `bot.flagged` audit lines (written once per address and hour) by outcome and place. Rows look like "signIn: asked". */
export function summariseBotFlags(rows: readonly BotFlagRow[]): BotFlagStats {
  const places = new Map<string, number>()
  let asked = 0
  let refused = 0
  for (const row of rows) {
    const [place, outcome] = String(row.detail ?? '').split(': ')
    if (outcome === 'refused') refused += 1
    else asked += 1
    if (place) places.set(place, (places.get(place) ?? 0) + 1)
  }
  return { total: rows.length, asked, refused, places: [...places].map(([place, count]) => ({ place, count })).sort((a, b) => b.count - a.count) }
}

/** Visitors the bot score flagged in the last `days` days. Null when the log cannot be read. */
export async function loadBotFlags(db: D1Like, days: number, now: Date): Promise<BotFlagStats | null> {
  try {
    const since = `${lastDays(days, now)[0]}T00:00:00.000Z`
    const { results } = await db.prepare("SELECT detail FROM `eg_audit_log` WHERE action = 'bot.flagged' AND created_at >= ? LIMIT 20000").bind(since).all()
    return summariseBotFlags((results ?? []) as BotFlagRow[])
  } catch {
    return null
  }
}
