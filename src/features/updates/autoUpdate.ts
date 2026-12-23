import { readManifest } from './check'
import { getMeta, setMeta } from './state'
import { latestFrom, parseVersion, updateAvailable } from './versions'

/**
 * Automatic updates for lean installs (the Deploy button's small repository). A lean install pins one published release in
 * engage.config.json, so "update" means committing a newer release number there. This module decides when that is safe and does it.
 * Only published releases count: drafts and prereleases never reach `latestFrom`. Forks stay manual, because their one-click update
 * syncs main, which holds unreleased work.
 */

export type AutoSettings = { enabled: boolean; delayDays: number; onlySmall: boolean }

/** On by default: wait three days after a release, and skip major version jumps. */
export const DEFAULT_AUTO: AutoSettings = { enabled: true, delayDays: 3, onlySmall: true }
export const MAX_DELAY_DAYS = 30

const KEYS = { enabled: 'auto_update', delay: 'auto_update_delay_days', small: 'auto_update_only_small', last: 'auto_update_last', pinned: 'auto_update_pinned' } as const

export type AutoResult = { version: string; at: string; status: 'updated' | 'needs-you' | 'failed'; message: string }

export function parseAutoSettings(raw: { enabled?: string | null; delay?: string | null; small?: string | null }): AutoSettings {
  const delay = Math.floor(Number(raw.delay))
  return {
    enabled: raw.enabled === null || raw.enabled === undefined ? DEFAULT_AUTO.enabled : raw.enabled !== 'off',
    delayDays: raw.delay !== null && raw.delay !== undefined && Number.isFinite(delay) && delay >= 0 && delay <= MAX_DELAY_DAYS ? delay : DEFAULT_AUTO.delayDays,
    onlySmall: raw.small === null || raw.small === undefined ? DEFAULT_AUTO.onlySmall : raw.small !== 'off',
  }
}

export async function readAutoSettings(db: D1Database): Promise<AutoSettings> {
  const [enabled, delay, small] = await Promise.all([getMeta(db, KEYS.enabled), getMeta(db, KEYS.delay), getMeta(db, KEYS.small)])
  return parseAutoSettings({ enabled, delay, small })
}

export async function saveAutoSettings(db: D1Database, next: Partial<AutoSettings>): Promise<AutoSettings> {
  const current = await readAutoSettings(db)
  const merged: AutoSettings = {
    enabled: typeof next.enabled === 'boolean' ? next.enabled : current.enabled,
    delayDays: typeof next.delayDays === 'number' && next.delayDays >= 0 && next.delayDays <= MAX_DELAY_DAYS ? Math.floor(next.delayDays) : current.delayDays,
    onlySmall: typeof next.onlySmall === 'boolean' ? next.onlySmall : current.onlySmall,
  }
  await setMeta(db, KEYS.enabled, merged.enabled ? 'on' : 'off')
  await setMeta(db, KEYS.delay, String(merged.delayDays))
  await setMeta(db, KEYS.small, merged.onlySmall ? 'on' : 'off')
  return merged
}

export async function readLastAuto(db: D1Database): Promise<AutoResult | null> {
  try {
    const raw = await getMeta(db, KEYS.last)
    return raw ? (JSON.parse(raw) as AutoResult) : null
  } catch {
    return null
  }
}

export type Latest = { version: string; tag: string; publishedAt: string | null; destructive: boolean; requiresMigration: boolean }

export type AutoReason = 'off' | 'not-lean' | 'no-release' | 'current' | 'already-pinned' | 'unknown-date' | 'waiting' | 'big-update' | 'destructive' | 'needs-migration'
export type AutoDecision = { apply: true; version: string } | { apply: false; reason: AutoReason }

/** Pure rule. `current` is the running version, `pinned` the last version this feature already committed. */
export function decideAutoUpdate(input: { settings: AutoSettings; lean: boolean; current: string; pinned: string | null; latest: Latest | null; now: Date }): AutoDecision {
  const { settings, latest } = input
  if (!input.lean) return { apply: false, reason: 'not-lean' }
  if (!settings.enabled) return { apply: false, reason: 'off' }
  if (!latest) return { apply: false, reason: 'no-release' }
  if (!updateAvailable(input.current, latest.version)) return { apply: false, reason: 'current' }
  if (input.pinned && !updateAvailable(input.pinned, latest.version)) return { apply: false, reason: 'already-pinned' }
  const published = latest.publishedAt ? Date.parse(latest.publishedAt) : NaN
  if (!Number.isFinite(published)) return { apply: false, reason: 'unknown-date' }
  if (input.now.getTime() - published < settings.delayDays * 86_400_000) return { apply: false, reason: 'waiting' }
  const from = parseVersion(input.current)
  const to = parseVersion(latest.version)
  if (!from || !to) return { apply: false, reason: 'no-release' }
  if (settings.onlySmall && to[0] !== from[0]) return { apply: false, reason: 'big-update' }
  if (latest.destructive) return { apply: false, reason: 'destructive' }
  if (latest.requiresMigration) return { apply: false, reason: 'needs-migration' }
  return { apply: true, version: latest.version }
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

/** The newest published release with its date and manifest flags. Null when GitHub cannot be read or has no release. */
export async function fetchLatestRelease(source: string, fetcher: Fetcher = fetch): Promise<Latest | null> {
  try {
    const res = await fetcher(`https://api.github.com/repos/${source}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'engage-auto-update' } })
    if (!res.ok) return null
    const body = (await res.json().catch((): null => null)) as { published_at?: unknown } | null
    const found = latestFrom(body)
    if (!found) return null
    const manifest = await readManifest(`https://github.com/${source}/releases/download/${encodeURIComponent(found.tag)}/manifest.json`, fetcher)
    return {
      version: found.version,
      tag: found.tag,
      publishedAt: typeof body?.published_at === 'string' ? body.published_at : null,
      // No manifest means we cannot prove the release is safe, so it is treated as needing a person.
      destructive: manifest ? manifest.destructive : true,
      requiresMigration: manifest ? manifest.requiresMigration : true,
    }
  } catch {
    return null
  }
}

export type AutoDeps = {
  db: D1Database
  lean: boolean
  current: string
  source: string
  now: Date
  /** Takes the safety backup. Returns an error message, or null when it finished. */
  backup: () => Promise<string | null>
  pin: (version: string) => Promise<{ ok: boolean; message: string }>
  notify: (subject: string, text: string) => Promise<void>
  latest?: () => Promise<Latest | null>
}

export type AutoRun = { decision: AutoDecision; result?: AutoResult }

async function record(db: D1Database, result: AutoResult): Promise<void> {
  await setMeta(db, KEYS.last, JSON.stringify(result))
}

/** One hourly pass. Never throws: a failure is recorded and tried again next hour (a person is only emailed once per release). */
export async function runAutoUpdate(deps: AutoDeps): Promise<AutoRun> {
  const settings = await readAutoSettings(deps.db)
  const latest = deps.lean && settings.enabled ? await (deps.latest ? deps.latest() : fetchLatestRelease(deps.source)) : null
  const pinned = await getMeta(deps.db, KEYS.pinned)
  const decision = decideAutoUpdate({ settings, lean: deps.lean, current: deps.current, pinned, latest, now: deps.now })
  const at = deps.now.toISOString()
  const last = await readLastAuto(deps.db)

  if (decision.apply === false) {
    const reason = decision.reason
    // A release that waits for a person (data change or table change) is told to the admins once.
    if (latest && (reason === 'destructive' || reason === 'needs-migration') && last?.version !== latest.version) {
      const message = reason === 'destructive' ? 'It changes existing data, so it needs your approval.' : 'It changes the database tables, so you run the migration step.'
      await record(deps.db, { version: latest.version, at, status: 'needs-you', message })
      await deps.notify(`Engage ${latest.version} is ready and needs you`, `Engage ${latest.version} is published, but it was not installed automatically. ${message}\n\nOpen Settings, System, Health, Site updates to install it.`).catch((): void => undefined)
    }
    return { decision }
  }

  try {
    const backupError = await deps.backup()
    if (backupError) {
      const result: AutoResult = { version: decision.version, at, status: 'failed', message: `The safety backup did not finish, so nothing was changed: ${backupError}` }
      await record(deps.db, result)
      return { decision, result }
    }
    const pin = await deps.pin(decision.version)
    if (!pin.ok) {
      const result: AutoResult = { version: decision.version, at, status: 'failed', message: pin.message }
      await record(deps.db, result)
      return { decision, result }
    }
    await setMeta(deps.db, KEYS.pinned, decision.version)
    const result: AutoResult = { version: decision.version, at, status: 'updated', message: `Updated automatically from ${deps.current} to ${decision.version}.` }
    await record(deps.db, result)
    await deps.notify(`Engage updated to ${decision.version}`, `${result.message}\n\nA backup was taken first. Cloudflare is rebuilding now; the new version is live in a few minutes.\n\nTo go back, open Settings, System, Health, Site updates and roll back to ${deps.current}. To stop automatic updates, switch "Update automatically" off there.`).catch((): void => undefined)
    return { decision, result }
  } catch (error) {
    const result: AutoResult = { version: decision.version, at, status: 'failed', message: String((error as Error)?.message || error) }
    await record(deps.db, result).catch((): void => undefined)
    return { decision, result }
  }
}
