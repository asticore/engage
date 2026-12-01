import type { SiteDomain } from './model'

/**
 * Per-domain email sender. Pure. Returns the email settings with this domain's sender address and reply-to laid over the
 * site-wide ones. A domain with neither set (or no domain) returns the settings unchanged, so mail keeps the site sender.
 */
export function withDomainSender<T extends { fromEmail?: unknown; replyToEmail?: unknown }>(settings: T, domain: Pick<SiteDomain, 'overrides'> | null | undefined): T {
  const sender = domain?.overrides.senderEmail
  const replyTo = domain?.overrides.replyToEmail
  if (!sender && !replyTo) return settings
  return { ...settings, ...(sender ? { fromEmail: sender } : {}), ...(replyTo ? { replyToEmail: replyTo } : {}) }
}
