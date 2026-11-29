/**
 * The shared vocabulary for sending mail.
 *
 * Callers (forms, members, backups) only ever see `SendEmailArgs` and
 * `SendEmailResult`; everything below that line is adapter plumbing. Keeping
 * the caller-facing shape here rather than in index.ts means an adapter can
 * import the types it needs without pulling the whole feature in behind it.
 */

export type EmailProviderKey =
  | 'resend'
  | 'ses-api'
  | 'mailgun'
  | 'postmark'
  | 'sendgrid'
  | 'cloudflare'
  | 'brevo'
  | 'mandrill'
  | 'smtp'

export type SendEmailArgs = {
  to: string | string[]
  subject: string
  html?: string
  text?: string
  /** Overrides the reply-to address configured in settings, when set. */
  replyTo?: string
  /** Which kind of email this is, as it appears in the email log (such as 'order.completed'). Defaults to 'other'. */
  template?: string
  /** Set when this message is a resend of an earlier log entry. */
  resentFrom?: number
  /**
   * Reminder or marketing mail. Each recipient is sent separately, addresses on
   * the suppression list are skipped, and the message carries a one-click
   * unsubscribe (List-Unsubscribe header plus a link in the body). Needs the
   * site's public address (SITE_URL) and ENGAGE_SECRET; without them it is refused.
   */
  bulk?: boolean
  /** For bulk mail that already has its own unsubscribe link (such as a cart reminder): used instead of a generated one. */
  unsubscribeUrl?: string
}

/**
 * Why a send did not happen. Callers branch on this rather than string-matching
 * the message - `disabled` and `not-configured` are normal states an operator
 * can fix, `provider-rejected` is the provider's own complaint and worth
 * surfacing verbatim.
 */
export type SendEmailFailure =
  | 'disabled'
  | 'not-configured'
  | 'invalid-message'
  | 'unsupported-provider'
  | 'provider-rejected'
  /** The email's switch is off in When emails are sent. Logged as skipped; nothing was attempted. */
  | 'turned-off'
  /** Every recipient is on the suppression list (unsubscribed, bounced or complained). Nothing was attempted. */
  | 'suppressed'

/**
 * Flat rather than a discriminated union on purpose: this project compiles with
 * `strictNullChecks` off, where narrowing a `{ ok: true } | { ok: false }` union
 * does not work and every caller would have to cast to read `error`. One shape
 * with optional members keeps `if (result.ok)` honest at the call site.
 */
export type SendEmailResult = {
  ok: boolean
  provider?: EmailProviderKey
  /** The provider's own id for the accepted message, when it gives one. */
  id?: string
  reason?: SendEmailFailure
  /** Safe to show an admin: either our own explanation or the provider's. */
  error?: string
  /** HTTP status from the provider, when the failure came from one. */
  status?: number
}

/** A message after defaults from settings have been folded in. */
export type OutgoingEmail = {
  to: string[]
  subject: string
  html?: string
  text?: string
  replyTo?: string
  fromEmail: string
  fromName?: string
  /** Extra message headers (such as List-Unsubscribe). Adapters that cannot send them ignore them. */
  headers?: Record<string, string>
}

export type ProviderResponse = { ok: boolean; id?: string; error?: string; status?: number }

export type EmailAdapter<Config> = (message: OutgoingEmail, config: Config) => Promise<ProviderResponse>

/**
 * The stored settings, described locally rather than imported from the
 * generated types. The generated file is rewritten whenever anyone regenerates
 * types; this feature should not break in the gap between a field changing and
 * that regeneration happening.
 */
export type EmailSettingsDoc = {
  /** The default provider. Wave 16: merged in from Integrations (see connections.ts). */
  provider?: string | null
  /** Tried only when the default fails with a transient error. 'none' or blank means no fallback. */
  fallbackProvider?: string | null
  /** More fallbacks after `fallbackProvider`, as a comma separated list of provider keys, tried in order. */
  fallbackOrder?: string | null
  fromName?: string | null
  fromEmail?: string | null
  replyToEmail?: string | null
  resend?: { apiKey?: string | null } | null
  brevo?: { apiKey?: string | null } | null
  mandrill?: { apiKey?: string | null } | null
  sms?: SmsSettingsDoc | null
  sesApi?: {
    accessKeyId?: string | null
    secretAccessKey?: string | null
    region?: string | null
  } | null
  mailgun?: {
    apiKey?: string | null
    domain?: string | null
    region?: string | null
  } | null
  postmark?: { serverToken?: string | null; messageStream?: string | null } | null
  sendgrid?: { apiKey?: string | null } | null
  cloudflare?: { apiToken?: string | null; accountId?: string | null } | null
  smtp?: { host?: string | null; port?: number | string | null; username?: string | null; password?: string | null; security?: string | null } | null
  testing?: { testRecipient?: string | null } | null
}

/** Text message settings, as stored in the communications group of Integrations. */
export type SmsSettingsDoc = {
  provider?: string | null
  twilio?: {
    accountSid?: string | null
    authToken?: string | null
    fromNumber?: string | null
    messagingServiceSid?: string | null
  } | null
  testPhone?: string | null
  /** Sign-in code texts: most per day (0 stops them), most per number per hour, and an optional list of calling codes. */
  dailyCap?: number | null
  perNumberLimit?: number | null
  allowedCountries?: string | null
  /** Off by default. When on, a shipped order sends one text (src/features/sms/shippedText.ts). */
  shippedOrderText?: boolean | number | null
}
