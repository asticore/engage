// @vitest-environment node
// Per-recipient cap on mail that anonymous visitors can trigger (memory fallback, no D1).
import { beforeEach, describe, expect, it } from 'vitest'

import { resetRateLimiter } from '@/features/security/rateLimit'
import { allowAnonymousMail, RECIPIENT_DAILY_CAP, RECIPIENT_HOURLY_CAP } from '@/features/security/recipientMailCap'

describe('allowAnonymousMail', () => {
  beforeEach(() => resetRateLimiter())

  it('allows a few mails per kind per hour, then refuses', async () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < RECIPIENT_HOURLY_CAP; i++) expect(await allowAnonymousMail('a@example.com', 'form-confirmation', now)).toBe(true)
    expect(await allowAnonymousMail('a@example.com', 'form-confirmation', now)).toBe(false)
  })

  it('ignores case and spaces in the address', async () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < RECIPIENT_HOURLY_CAP; i++) await allowAnonymousMail('Victim@Example.com', 'chat-transcript', now)
    expect(await allowAnonymousMail('  victim@example.COM ', 'chat-transcript', now)).toBe(false)
  })

  it('does not block other recipients or other kinds', async () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < RECIPIENT_HOURLY_CAP + 1; i++) await allowAnonymousMail('a@example.com', 'form-confirmation', now)
    expect(await allowAnonymousMail('b@example.com', 'form-confirmation', now)).toBe(true)
    expect(await allowAnonymousMail('a@example.com', 'quote-received', now)).toBe(true)
  })

  it('opens again after the hour', async () => {
    const now = 1_700_000_000_000
    for (let i = 0; i < RECIPIENT_HOURLY_CAP + 1; i++) await allowAnonymousMail('a@example.com', 'form-confirmation', now)
    expect(await allowAnonymousMail('a@example.com', 'form-confirmation', now + 3_700_000)).toBe(true)
  })

  it('caps the daily total across kinds', async () => {
    const now = 1_700_000_000_000
    const kinds = ['k1', 'k2', 'k3', 'k4', 'k5']
    let ok = 0
    for (let i = 0; i < RECIPIENT_DAILY_CAP + 4; i++) if (await allowAnonymousMail('a@example.com', kinds[i % kinds.length]!, now)) ok++
    expect(ok).toBe(RECIPIENT_DAILY_CAP)
  })

  it('refuses an empty address', async () => {
    expect(await allowAnonymousMail('  ', 'x')).toBe(false)
  })
})
