import type { SecuritySettings } from './settings'

/**
 * The audit trail: who did what, when, from where.
 *
 * Writes go straight to D1 with bound parameters rather than through the
 * engine, for three reasons. It works from the request middleware, where the
 * engine is not loaded and loading it would cost more than the request it is
 * recording. It cannot recurse - an engine write would fire the very hooks
 * that call this. And it survives the collection below being unregistered,
 * which matters because the log is most valuable in exactly the messy
 * situations where something else is misconfigured.
 *
 * Every function here swallows its own errors. An audit trail that can fail a
 * request is a denial of service with extra steps; a missing entry is bad, a
 * site that will not serve pages because it could not write one is worse. The
 * failure is logged to the console, which is where an operator will look.
 */

export { AUDIT_TABLE, PROTECTED_AUDIT_ACTIONS, ACTIVITY_HIDDEN_ACTIONS } from './auditConstants'
import { ACTIVITY_HIDDEN_ACTIONS, AUDIT_TABLE, NOT_REWARD_SQL } from './auditConstants'

export type AuditAction =
  | 'login.success'
  | 'login.failed'
  | 'login.locked'
  | 'logout'
  | 'session.expired'
  | 'create'
  | 'update'
  | 'delete'
  | 'settings.update'
  | 'consent.update'
  | 'rate-limit.blocked'
  | 'captcha.failed'
  | 'bot.flagged'
  | 'probe.blocked'
  | 'ip.blocked'
  | 'ip.rule'
  | 'domain-signup.rule'
  | 'domain-signup.granted'
  | 'domain-signup.held'
  | 'rate-rule'
  | 'csp.builder'
  | 'frontend-assets.save'
  | 'custom-element.save'
  | 'custom-element.delete'
  | 'product-template.save'
  | 'maps-weather.save'
  | 'user.banned'
  | 'user.unbanned'
  | 'wholesale.approved'
  | 'wholesale.rejected'
  | 'customer.tags-changed'
  | 'user.bulk'
  | 'two-factor.enrolled'
  | 'two-factor.failed'
  | 'two-factor.verified'
  | 'two-factor.disabled'
  | 'two-factor.backup-codes'
  | 'two-factor.reset'
  | 'two-factor.sms-sent'
  | 'session.revoked'
  | 'session.revoked-others'
  | 'session.revoked-all'
  | 'session.admin-revoked'
  | 'social.login'
  | 'social.linked'
  | 'social.unlinked'
  | 'social.refused'
  | 'passwordless.requested'
  | 'passwordless.login'
  | 'passwordless.refused'
  | 'passkey.registered'
  | 'passkey.login'
  | 'passkey.removed'
  | 'passkey.refused'
  | 'api-key.created'
  | 'api-category.changed'
  | 'api-key.rotated'
  | 'api-key.revoked'
  | 'api-key.used'
  | 'api-key.refused'
  | 'api-token.issued'
  | 'one-time-token.issued'
  | 'one-time-token.used'
  | 'signing-key.rotated'
  | 'privacy.request'
  | 'privacy.decide'
  | 'privacy.erase'
  | 'privacy.export'
  | 'impersonation.started'
  | 'impersonation.ended'
  | 'impersonation.refused'
  | 'organization.created'
  | 'organization.updated'
  | 'organization.deleted'
  | 'organization.member-removed'
  | 'organization.member-left'
  | 'organization.role-changed'
  | 'organization.owner-transferred'
  | 'organization.invite-sent'
  | 'organization.invite-accepted'
  | 'organization.invite-declined'
  | 'organization.invite-canceled'
  | 'organization.refused'
  | 'organization.transfer-requested'
  | 'organization.transfer-accepted'
  | 'organization.transfer-declined'
  | 'organization.transfer-canceled'
  | 'organization.delegation-created'
  | 'organization.delegation-revoked'
  | 'organization.delegate-action'
  | 'password.changed'
  | 'password.reset'
  | 'email.verified'
  | 'email.refused'
  | 'password-group.created'
  | 'password-group.rotated'
  | 'password-group.updated'
  | 'password-group.deleted'
  | 'password-group.assigned'
  | 'password-group.unlock'
  | 'password-group.unlock-failed'
  | 'password-group.refused'
  | 'database.table-dropped'
  | 'database.section-emptied'
  | 'bulk.created'
  | 'bulk.undone'
  | 'publish'
  | 'unpublish'
  | 'export'
  | 'activity.cleared'

/**
 * Every action an account-security event can write. The admin review screen
 * (/security/audit) lists exactly these, so an event added to the union above
 * and left out of this list would be written but never shown.
 */
export const AUTH_AUDIT_ACTIONS: readonly AuditAction[] = [
  'login.success',
  'login.failed',
  'login.locked',
  'logout',
  'session.expired',
  'rate-limit.blocked',
  'captcha.failed',
  'bot.flagged',
  'password.changed',
  'password.reset',
  'email.verified',
  'email.refused',
  'two-factor.enrolled',
  'two-factor.failed',
  'two-factor.verified',
  'two-factor.disabled',
  'two-factor.backup-codes',
  'two-factor.reset',
  'two-factor.sms-sent',
  'session.revoked',
  'session.revoked-others',
  'session.revoked-all',
  'session.admin-revoked',
  'social.login',
  'social.linked',
  'social.unlinked',
  'social.refused',
  'passwordless.requested',
  'passwordless.login',
  'passwordless.refused',
  'passkey.registered',
  'passkey.login',
  'passkey.removed',
  'passkey.refused',
  'api-key.created',
  'api-category.changed',
  'api-key.rotated',
  'api-key.revoked',
  'api-key.used',
  'api-key.refused',
  'api-token.issued',
  'one-time-token.issued',
  'one-time-token.used',
  'signing-key.rotated',
  'impersonation.started',
  'impersonation.ended',
  'impersonation.refused',
  'organization.created',
  'organization.updated',
  'organization.deleted',
  'organization.member-removed',
  'organization.member-left',
  'organization.role-changed',
  'organization.owner-transferred',
  'organization.invite-sent',
  'organization.invite-accepted',
  'organization.invite-declined',
  'organization.invite-canceled',
  'organization.refused',
  'organization.transfer-requested',
  'organization.transfer-accepted',
  'organization.transfer-declined',
  'organization.transfer-canceled',
  'organization.delegation-created',
  'organization.delegation-revoked',
  'organization.delegate-action',
  'password-group.created',
  'password-group.rotated',
  'password-group.updated',
  'password-group.deleted',
  'password-group.assigned',
  'password-group.unlock',
  'password-group.unlock-failed',
  'password-group.refused',
  'database.table-dropped',
  'database.section-emptied',
  'bulk.created',
  'bulk.undone',
]

export type AuditEntry = {
  action: AuditAction
  actorId?: number | string | null
  actorEmail?: string | null
  collectionSlug?: string | null
  documentId?: number | string | null
  ip?: string | null
  userAgent?: string | null
  /** Free text for the one detail that makes the entry worth reading later. */
  detail?: string | null
  /**
   * The customer whose account the request was acting on, when an admin made
   * it while signed in as them. Set only by `impersonatorTag`, so `actorId`
   * then names the real admin. Stored at the front of `detail` rather than in
   * a column of its own, so the table needs no migration.
   */
  impersonating?: number | string | null
}

type D1Like = {
  prepare: (query: string) => {
    bind: (...values: unknown[]) => { run: () => Promise<unknown>; all: () => Promise<{ results?: unknown[] }> }
    run: () => Promise<unknown>
    all: () => Promise<{ results?: unknown[] }>
  }
}

/** Puts `impersonating: <id>` in front of the detail text, so the admin review screen shows it without a new column. */
const withImpersonating = (entry: AuditEntry): string | null => {
  if (entry.impersonating === null || entry.impersonating === undefined) return entry.detail ?? null
  const tag = `impersonating: ${entry.impersonating}`
  return entry.detail ? `${tag}; ${entry.detail}` : tag
}

/**
 * When the request is an admin acting through "sign in as customer", the real
 * admin and the customer. Null otherwise. The impersonation module is loaded
 * on demand, so the request paths that never impersonate do not load its store.
 * Never throws: an unreadable cookie or store means no tag, not a failed write.
 */
export async function impersonatorTag(
  cookieHeader: string | null | undefined,
  actorId: number | string | null | undefined,
): Promise<Pick<AuditEntry, 'actorId' | 'actorEmail' | 'impersonating'> | null> {
  if (!cookieHeader || actorId === null || actorId === undefined) return null
  try {
    const { impersonatorForAudit } = await import('@/features/impersonation/audit')
    return await impersonatorForAudit(cookieHeader, actorId)
  } catch {
    return null
  }
}

async function getD1(): Promise<D1Like | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const context = await getCloudflareContext({ async: true })
    return (context?.env?.D1 as unknown as D1Like) ?? null
  } catch {
    return null
  }
}

/** Keeps one oversized user agent or error message from bloating the table. */
const clip = (value: unknown, max: number): string | null => {
  if (value === null || value === undefined) return null
  const text = String(value)
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export type AuditDrainPayload = { action: string; actorEmail: string; collection: string; documentId: string; ip: string; detail: string; createdAt: string }
let auditSink: ((payload: AuditDrainPayload) => void) | null = null

/** Registered once by the engine (server only), so this module never imports the webhook code itself. */
export function setAuditSink(sink: ((payload: AuditDrainPayload) => void) | null): void {
  auditSink = sink
}

export async function recordAuditEvent(entry: AuditEntry, settings: SecuritySettings): Promise<void> {
  if (!settings.featureEnabled || !settings.auditLog.enabled) return

  try {
    const db = await getD1()
    if (!db) return

    const now = new Date().toISOString()

    await db
      .prepare(
        `INSERT INTO \`${AUDIT_TABLE}\`
           (action, actor_id, actor_email, collection_slug, document_id, ip, user_agent, detail, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        entry.action,
        entry.actorId ?? null,
        clip(entry.actorEmail, 255),
        clip(entry.collectionSlug, 64),
        clip(entry.documentId, 64),
        clip(entry.ip, 64),
        clip(entry.userAgent, 255),
        clip(withImpersonating(entry), 1000),
        now,
        now,
      )
      .run()

    // Audit log drain: every ordinary entry is also offered to the registered sink (webhooks subscribed to `audit.recorded`).
    // The noisy request-level entries and the webhook system's own entries are left out, so the drain cannot loop.
    if (auditSink && !ACTIVITY_HIDDEN_ACTIONS.includes(entry.action) && !entry.action.startsWith('webhook.') && entry.collectionSlug !== 'webhooks') {
      auditSink({ action: entry.action, actorEmail: entry.actorEmail ?? '', collection: entry.collectionSlug ?? '', documentId: String(entry.documentId ?? ''), ip: entry.ip ?? '', detail: clip(withImpersonating(entry), 1000) ?? '', createdAt: now })
    }
  } catch (error) {
    console.error(JSON.stringify({ level: 'warn', msg: 'Audit entry not written', error: String(error) }))
  }
}

/**
 * Deletes entries past the retention window.
 *
 * Called opportunistically rather than on a schedule - there is no cron here -
 * so it is sampled from the write path (see `maybePruneAuditLog`). That makes
 * pruning proportional to write volume, which is the right shape: a busy site
 * prunes often, an idle one has nothing to prune.
 */
export async function pruneAuditLog(settings: SecuritySettings): Promise<number> {
  if (!settings.featureEnabled || !settings.auditLog.enabled) return 0

  try {
    const db = await getD1()
    if (!db) return 0

    const cutoff = new Date(Date.now() - settings.auditLog.retentionDays * 86_400_000).toISOString()
    await db.prepare(`DELETE FROM \`${AUDIT_TABLE}\` WHERE created_at < ? AND ${NOT_REWARD_SQL}`).bind(cutoff).run()
    return 1
  } catch (error) {
    console.error(JSON.stringify({ level: 'warn', msg: 'Audit prune failed', error: String(error) }))
    return 0
  }
}

/** One write in every two hundred also prunes. */
const PRUNE_SAMPLE_RATE = 0.005

export async function maybePruneAuditLog(settings: SecuritySettings): Promise<void> {
  if (Math.random() > PRUNE_SAMPLE_RATE) return
  await pruneAuditLog(settings)
}

/** Both together, for the common case at the end of a request. */
export async function audit(entry: AuditEntry, settings: SecuritySettings): Promise<void> {
  await recordAuditEvent(entry, settings)
  await maybePruneAuditLog(settings)
}

/** Pulls the address and agent off a request, in the shape an entry wants. */
export function auditContext(request: Request): Pick<AuditEntry, 'ip' | 'userAgent'> & { cookie?: string | null } {
  return {
    ip:
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-real-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      null,
    userAgent: request.headers.get('user-agent'),
    // Read only to tag the entry with an impersonating admin; never stored as it is.
    cookie: request.headers.get('cookie'),
  }
}

