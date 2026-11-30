// Phone number sign-in (Task 36, 18f): a neutral answer for every number, one account per number,
// the code works once, and the second step still applies. In-memory fakes, no Twilio, no database.
import { describe, expect, it } from 'vitest'

import { requestPhoneCode, verifyPhoneCode, type PhoneSignInDeps } from '@/features/accounts/phoneSignIn'
import type { EmailOtpRow, EmailOtpStore } from '@/features/security/twoFactorEmail'
import type { SmsOtpDeps } from '@/features/security/twoFactorSms'

const PHONE = '+61400000000'

function memoryStore(): EmailOtpStore {
  const rows: EmailOtpRow[] = []
  let next = 1
  return {
    async insert(row) {
      rows.push({ ...row, id: next++, attempts: 0, usedAt: null })
    },
    async invalidateOpen(userId, purpose, at) {
      for (const row of rows) if (row.userId === userId && row.purpose === purpose && !row.usedAt) row.usedAt = at
    },
    async findLatestOpen(userId, purpose) {
      return [...rows].reverse().find((row) => row.userId === userId && row.purpose === purpose && !row.usedAt) ?? null
    },
    async setAttempts(id, attempts) {
      const row = rows.find((r) => r.id === id)
      if (row) row.attempts = attempts
    },
    async consume(id, at) {
      const row = rows.find((r) => r.id === id)
      if (!row || row.usedAt) return false
      row.usedAt = at
      return true
    },
    async countSince(purposes, sinceIso) {
      return rows.filter((r) => purposes.includes(r.purpose) && r.createdAt >= sinceIso).length
    },
  }
}

type Account = { id: number; roles: string[]; twoFactorPhone: string; lockUntil?: string | null }

function setup(accounts: Account[], login: Record<string, unknown> = { token: 'tok' }) {
  const texts: Array<{ to: string; body: string }> = []
  const audits: string[] = []
  const otp: SmsOtpDeps = {
    store: memoryStore(),
    send: async (to, body) => {
      texts.push({ to, body })
      return { ok: true }
    },
    limiter: async () => ({ limited: false }),
    policy: { dailyCap: 200, perNumberLimit: 5, allowedCountries: [] },
  }
  const engine = {
    find: async ({ where }: { where: { twoFactorPhone: { equals: string } } }) => ({ docs: accounts.filter((a) => a.twoFactorPhone === where.twoFactorPhone.equals) }),
    loginAsUser: async () => login,
  }
  const deps: PhoneSignInDeps = {
    engine: engine as never,
    otp,
    allowAdmins: false,
    audit: async (action) => {
      audits.push(action)
    },
  }
  const lastCode = (): string => /(\d{6})/.exec(texts[texts.length - 1]?.body ?? '')?.[1] ?? ''
  return { deps, texts, audits, lastCode }
}

describe('phone number sign-in', () => {
  it('texts a code to a known number and signs in with it once', async () => {
    const { deps, texts, lastCode } = setup([{ id: 7, roles: ['customer'], twoFactorPhone: PHONE }])
    const asked = await requestPhoneCode(deps, { phone: PHONE })
    expect(asked.ok).toBe(true)
    expect(texts).toHaveLength(1)
    const code = lastCode()
    expect(await verifyPhoneCode(deps, { phone: PHONE, code })).toEqual({ status: 'ok', token: 'tok' })
    expect((await verifyPhoneCode(deps, { phone: PHONE, code })).status).toBe('refused')
  })

  it('gives the same answer for an unknown number and sends nothing', async () => {
    const known = setup([{ id: 7, roles: ['customer'], twoFactorPhone: PHONE }])
    const unknown = setup([])
    const a = await requestPhoneCode(known.deps, { phone: PHONE })
    const b = await requestPhoneCode(unknown.deps, { phone: PHONE })
    expect(b).toEqual(a)
    expect(unknown.texts).toHaveLength(0)
  })

  it('refuses a number held by two accounts', async () => {
    const { deps, texts } = setup([
      { id: 1, roles: ['customer'], twoFactorPhone: PHONE },
      { id: 2, roles: ['customer'], twoFactorPhone: PHONE },
    ])
    await requestPhoneCode(deps, { phone: PHONE })
    expect(texts).toHaveLength(0)
  })

  it('keeps admins out unless allowed, and locked accounts out always', async () => {
    const admin = setup([{ id: 3, roles: ['admin'], twoFactorPhone: PHONE }])
    await requestPhoneCode(admin.deps, { phone: PHONE })
    expect(admin.texts).toHaveLength(0)
    const locked = setup([{ id: 4, roles: ['customer'], twoFactorPhone: PHONE, lockUntil: new Date(Date.now() + 60_000).toISOString() }])
    await requestPhoneCode(locked.deps, { phone: PHONE })
    expect(locked.texts).toHaveLength(0)
  })

  it('refuses a wrong code and a malformed number', async () => {
    const { deps, lastCode } = setup([{ id: 7, roles: ['customer'], twoFactorPhone: PHONE }])
    await requestPhoneCode(deps, { phone: PHONE })
    const wrong = lastCode() === '000000' ? '111111' : '000000'
    expect((await verifyPhoneCode(deps, { phone: PHONE, code: wrong })).status).toBe('refused')
    expect((await requestPhoneCode(deps, { phone: 'nope' })).ok).toBe(false)
  })

  it('hands on to the second step when the account has one', async () => {
    const { deps, lastCode } = setup([{ id: 7, roles: ['customer'], twoFactorPhone: PHONE }], { twoFactorRequired: true, pendingToken: 'pending' })
    await requestPhoneCode(deps, { phone: PHONE })
    expect(await verifyPhoneCode(deps, { phone: PHONE, code: lastCode() })).toMatchObject({ status: 'two-factor', pendingToken: 'pending' })
  })
})
