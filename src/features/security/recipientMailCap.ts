import { hitShared } from './rateLimit'

/**
 * Per-recipient cap on mail that an anonymous visitor can trigger: a form confirmation, a quote
 * acknowledgment, a chat transcript, a comment reply notice. Those routes email an address the
 * visitor typed, so without a cap anyone can use the site to flood a third person's inbox. The
 * per-client limits on those routes do not help, because the address is the target, not the sender.
 *
 * Each recipient gets a few mails per hour for each kind and a daily total across kinds. The counts
 * live in D1 through `hitShared`, so every isolate sees the same number. A real person who submits
 * a form twice, or three forms in a morning, is never near the limit.
 */
export const RECIPIENT_HOURLY_CAP = 3
export const RECIPIENT_DAILY_CAP = 12

const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

const normalise = (address: string): string => address.trim().toLowerCase().slice(0, 254)

/** True when the mail may go out. Counts the attempt. Never throws: a failed check allows the mail. */
export async function allowAnonymousMail(address: string, kind: string, now?: number): Promise<boolean> {
  const to = normalise(address)
  if (!to) return false
  try {
    const hourly = await hitShared(`mail-rcpt:${kind}:${to}`, RECIPIENT_HOURLY_CAP, { windowMs: HOUR_MS, now })
    const daily = await hitShared(`mail-rcpt-day:${to}`, RECIPIENT_DAILY_CAP, { windowMs: DAY_MS, now })
    return !hourly.limited && !daily.limited
  } catch {
    return true
  }
}
