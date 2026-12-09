import { mergeConnections, filled, type CommunicationsDoc } from './connections'
import { isSupportedProvider, resolveProvider } from './providers'

/**
 * Server-side guard for the Integrations email section: choosing a provider as
 * the default (or fallback) while its required fields are blank is refused,
 * and the message names the exact field and the section it belongs in.
 *
 * Only a changed choice is checked, so saving something unrelated on the page
 * is never blocked by an old, half-finished provider choice.
 */

type Bag = Record<string, unknown> | null | undefined

const SECTION: Record<string, string> = {
  cloudflare: 'Cloudflare Email',
  resend: 'Resend',
  'ses-api': 'Amazon SES',
  mailgun: 'Mailgun',
  postmark: 'Postmark',
  sendgrid: 'SendGrid',
  brevo: 'Brevo',
  mandrill: 'Mandrill',
  smtp: 'SMTP',
}

const group = (doc: Bag): CommunicationsDoc => {
  const value = doc?.communications
  return value && typeof value === 'object' ? (value as CommunicationsDoc) : null
}

/** The communications settings after applying the incoming save over what is stored. */
const applied = (data: Bag, existing: Bag): NonNullable<CommunicationsDoc> => {
  const incoming = (group(data) ?? {}) as Record<string, unknown>
  const stored = (group(existing) ?? {}) as Record<string, unknown>
  const out: Record<string, unknown> = { ...stored }
  for (const [key, value] of Object.entries(incoming)) {
    out[key] =
      value && typeof value === 'object' && !Array.isArray(value)
        ? { ...((stored[key] as object) ?? {}), ...(value as object) }
        : value
  }
  return out as NonNullable<CommunicationsDoc>
}

/** A message naming what is missing, or null when the save is fine. */
export function connectionProblem(data: Bag, existing: Bag): string | null {
  const incoming = group(data)
  if (!incoming) return null
  const before = group(existing)
  const after = applied(data, existing)
  const settings = mergeConnections(after, null)

  const checks: Array<{ role: string; was: unknown; now: unknown }> = [
    { role: 'default', was: before?.defaultProvider, now: after.defaultProvider },
    { role: 'fallback', was: before?.fallbackProvider, now: after.fallbackProvider },
  ]

  for (const { role, was, now } of checks) {
    const key = filled(now)
    if (!key || key === 'none' || key === filled(was) || !isSupportedProvider(key)) continue
    const { missing } = resolveProvider(key, settings)
    if (missing.length === 0) continue
    const section = SECTION[key] ?? key
    return `Cannot use ${section} as the ${role} email provider yet. In the "${section}" section, fill in: ${missing.join(', ')}.`
  }
  return null
}

/** Global `beforeChange` hook. Throws so the save is refused with the message. */
export const refuseIncompleteProvider = (args: { data?: Bag; originalDoc?: Bag }): Bag => {
  const problem = connectionProblem(args.data, args.originalDoc)
  if (problem) throw new Error(problem)
  return args.data
}
