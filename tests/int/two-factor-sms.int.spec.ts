// SMS codes as a second step (Task 36, 18f): the send gates, the one-number binding, enrolment,
// removal, and the sign-in step. In-memory fakes, no Twilio and no database.
import { describe, expect, it } from 'vitest'

import type { AuthDbOps, AuthUserRow, SmsOtpOps } from '@/localapi/auth'
import { hashPassword, login, loginWithSecondFactor, sendSecondFactorSms, TwoFactorCodeError, verifyPassword } from '@/localapi/auth'
import { confirmSmsEnrolment, removeSmsPhone, type TwoFactorStore } from '@/features/security/twoFactor'
import type { EmailOtpRow, EmailOtpStore } from '@/features/security/twoFactorEmail'
import {
  countryAllowed,
  normalisePhone,
  parseCountryCodes,
  policyFrom,
  sendSmsOtp,
  verifySmsOtp,
  type SmsOtpDeps,
} from '@/features/security/twoFactorSms'

const SECRET = 'sms-test-secret'
const PASSWORD = 'correct horse battery staple'
const PHONE = '+61400000000'

function memoryStore(): EmailOtpStore & { rows: EmailOtpRow[] } {
  const rows: EmailOtpRow[] = []
  let next = 1
  return {
    rows,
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

function setup(overrides: Partial<SmsOtpDeps['policy']> = {}) {
  const store = memoryStore()
  const texts: Array<{ to: string; body: string }> = []
  const counts = new Map<string, number>()
  const deps: SmsOtpDeps = {
    store,
    send: async (to, body) => {
      texts.push({ to, body })
      return { ok: true }
    },
    limiter: async (key, limit) => {
      counts.set(key, (counts.get(key) ?? 0) + 1)
      return { limited: (counts.get(key) ?? 0) > limit }
    },
    policy: { dailyCap: 200, perNumberLimit: 5, allowedCountries: [], ...overrides },
  }
  const lastCode = (): string => /(\d{6})/.exec(texts[texts.length - 1]?.body ?? '')?.[1] ?? ''
  return { deps, store, texts, lastCode }
}

describe('phone and policy helpers', () => {
  it('turns typed numbers into international format, or refuses', () => {
    expect(normalisePhone('+61 400 000 000')).toBe('+61400000000')
    expect(normalisePhone('0061 (400) 000-000')).toBe('+61400000000')
    expect(normalisePhone('0400 000 000')).toBeNull()
    expect(normalisePhone('')).toBeNull()
    expect(normalisePhone(42)).toBeNull()
  })

  it('reads the country allow list and applies it', () => {
    expect(parseCountryCodes('+61, +64;1 abc')).toEqual(['+61', '+64', '+1'])
    expect(parseCountryCodes('')).toEqual([])
    expect(countryAllowed([], PHONE)).toBe(true)
    expect(countryAllowed(['+64', '+1'], PHONE)).toBe(false)
    expect(countryAllowed(['+61'], PHONE)).toBe(true)
  })

  it('falls back to safe defaults for a blank or odd policy', () => {
    expect(policyFrom(null)).toEqual({ dailyCap: 200, perNumberLimit: 5, allowedCountries: [] })
    expect(policyFrom({ dailyCap: 0, perNumberLimit: 0, allowedCountries: '+61' })).toEqual({ dailyCap: 0, perNumberLimit: 5, allowedCountries: ['+61'] })
  })
})

describe('sending and checking a code', () => {
  it('texts a six-digit code that works once', async () => {
    const { deps, texts, lastCode } = setup()
    expect(await sendSmsOtp(deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })).toMatchObject({ ok: true })
    expect(texts).toHaveLength(1)
    expect(texts[0].to).toBe(PHONE)
    const code = lastCode()
    expect(code).toMatch(/^\d{6}$/)
    expect(await verifySmsOtp(deps, { userId: 1, code: '000000', purpose: 'sms-login' })).toBe(false)
    expect(await verifySmsOtp(deps, { userId: 1, code, purpose: 'sms-login' })).toBe(true)
    expect(await verifySmsOtp(deps, { userId: 1, code, purpose: 'sms-login' })).toBe(false)
  })

  it('dies after five wrong tries', async () => {
    const { deps, lastCode } = setup()
    await sendSmsOtp(deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })
    const code = lastCode()
    for (let i = 0; i < 5; i += 1) await verifySmsOtp(deps, { userId: 1, code: '111111', purpose: 'sms-login' })
    expect(await verifySmsOtp(deps, { userId: 1, code, purpose: 'sms-login' })).toBe(false)
  })

  it('binds an enrolment code to the number it was sent to', async () => {
    const { deps, lastCode } = setup()
    await sendSmsOtp(deps, { userId: 1, phone: PHONE, purpose: 'sms-enrol' })
    const code = lastCode()
    expect(await verifySmsOtp(deps, { userId: 1, code, purpose: 'sms-enrol', phone: '+61411111111' })).toBe(false)
    expect(await verifySmsOtp(deps, { userId: 1, code, purpose: 'sms-enrol', phone: PHONE })).toBe(true)
  })

  it('refuses a bad number, a blocked country, a spent daily cap and a hammered number', async () => {
    const bad = setup()
    expect((await sendSmsOtp(bad.deps, { userId: 1, phone: '0400', purpose: 'sms-login' })).ok).toBe(false)
    expect(bad.texts).toHaveLength(0)

    const blocked = setup({ allowedCountries: ['+64'] })
    expect((await sendSmsOtp(blocked.deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })).ok).toBe(false)
    expect(blocked.texts).toHaveLength(0)

    const capped = setup({ dailyCap: 1 })
    expect((await sendSmsOtp(capped.deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })).ok).toBe(true)
    expect((await sendSmsOtp(capped.deps, { userId: 2, phone: '+61422222222', purpose: 'sms-login' })).ok).toBe(false)
    expect(capped.texts).toHaveLength(1)

    const off = setup({ dailyCap: 0 })
    expect((await sendSmsOtp(off.deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })).ok).toBe(false)

    const hammered = setup({ perNumberLimit: 1 })
    expect((await sendSmsOtp(hammered.deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })).ok).toBe(true)
    expect((await sendSmsOtp(hammered.deps, { userId: 2, phone: PHONE, purpose: 'sms-login' })).ok).toBe(false)
  })

  it('ends the code when the text could not be sent', async () => {
    const { deps, store } = setup()
    deps.send = async () => ({ ok: false, error: 'down' })
    expect((await sendSmsOtp(deps, { userId: 1, phone: PHONE, purpose: 'sms-login' })).ok).toBe(false)
    expect(store.rows.every((r) => r.usedAt)).toBe(true)
  })
})

function makeDb(initial: Partial<AuthUserRow>[]): AuthDbOps & TwoFactorStore & { rows: AuthUserRow[] } {
  const rows = initial.map((r) => ({ ...r })) as AuthUserRow[]
  return {
    rows,
    async findByEmail(email) {
      return rows.find((r) => r.email === email) ?? null
    },
    async findByID(id) {
      return rows.find((r) => r.id === id) ?? null
    },
    async findByResetToken() {
      return null
    },
    async updateByID(id, data) {
      const idx = rows.findIndex((r) => r.id === id)
      if (idx === -1) return null
      rows[idx] = { ...rows[idx], ...data } as AuthUserRow
      return rows[idx]
    },
    checkPassword: (row, password) => verifyPassword(password, row.salt, row.hash),
  }
}

const makeUser = (): Partial<AuthUserRow> => {
  const { salt, hash } = hashPassword(PASSWORD)
  return { id: 1, email: 'user@example.com', roles: ['customer'], salt, hash, loginAttempts: 0, lockUntil: null, sessions: [], updatedAt: '2026-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z' }
}

describe('enrolment and removal', () => {
  it('enrols a person with no second step and returns backup codes once', async () => {
    const db = makeDb([makeUser()])
    const result = await confirmSmsEnrolment(db, { id: 1 }, PHONE, async () => true)
    expect(result.ok).toBe(true)
    expect(result.backupCodes).toHaveLength(10)
    expect(db.rows[0]).toMatchObject({ twoFactorEnabled: true, twoFactorPhone: PHONE })
  })

  it('only adds the phone for a person who already has a second step', async () => {
    const db = makeDb([{ ...makeUser(), twoFactorEnabled: true, twoFactorConfirmedAt: '2026-01-02T00:00:00.000Z', twoFactorSecret: 'x', twoFactorBackupHashes: '[]' }])
    const result = await confirmSmsEnrolment(db, { id: 1 }, PHONE, async () => true)
    expect(result).toEqual({ ok: true })
    expect(db.rows[0].twoFactorPhone).toBe(PHONE)
  })

  it('changes nothing when the code is wrong', async () => {
    const db = makeDb([makeUser()])
    expect((await confirmSmsEnrolment(db, { id: 1 }, PHONE, async () => false)).ok).toBe(false)
    expect(db.rows[0].twoFactorEnabled).toBeFalsy()
    expect(db.rows[0].twoFactorPhone).toBeUndefined()
  })

  it('removes the number only with the password', async () => {
    const db = makeDb([{ ...makeUser(), twoFactorPhone: PHONE }])
    expect((await removeSmsPhone(db, { id: 1 }, 'wrong')).ok).toBe(false)
    expect(db.rows[0].twoFactorPhone).toBe(PHONE)
    expect((await removeSmsPhone(db, { id: 1 }, PASSWORD)).ok).toBe(true)
    expect(db.rows[0].twoFactorPhone).toBeNull()
  })
})

describe('signing in with a texted code', () => {
  const smsOps = (): SmsOtpOps & { sent: number; accepted: string } => ({
    sent: 0,
    accepted: '424242',
    async verify(_userId, code) {
      return code === this.accepted
    },
    async send() {
      this.sent += 1
      return { ok: true, message: 'sent' }
    },
  })

  const enrolled = async () => {
    const db = makeDb([makeUser()])
    await confirmSmsEnrolment(db, { id: 1 }, PHONE, async () => true)
    return db
  }

  it('texts a code only for a genuine pending token, and accepts it', async () => {
    const db = await enrolled()
    const ops = smsOps()
    db.smsOtp = ops
    const first = await login(db, { email: 'user@example.com', password: PASSWORD, secret: SECRET })
    expect(first.twoFactorRequired).toBe(true)
    const client = { pendingBinding: first.pendingBinding }

    expect(await sendSecondFactorSms(db, { pendingToken: first.pendingToken!, secret: SECRET, client })).toMatchObject({ ok: true })
    expect(ops.sent).toBe(1)
    await expect(sendSecondFactorSms(db, { pendingToken: 'forged', secret: SECRET })).rejects.toBeInstanceOf(TwoFactorCodeError)
    expect(ops.sent).toBe(1)

    await expect(loginWithSecondFactor(db, { pendingToken: first.pendingToken!, code: '000000', method: 'sms', secret: SECRET, client })).rejects.toBeInstanceOf(TwoFactorCodeError)
    const done = await loginWithSecondFactor(db, { pendingToken: first.pendingToken!, code: '424242', method: 'sms', secret: SECRET, client })
    expect(done.token).toBeTruthy()
  })

  it('refuses when SMS is not wired or the account has no number', async () => {
    const db = await enrolled()
    const first = await login(db, { email: 'user@example.com', password: PASSWORD, secret: SECRET })
    const client = { pendingBinding: first.pendingBinding }
    expect(await sendSecondFactorSms(db, { pendingToken: first.pendingToken!, secret: SECRET, client })).toMatchObject({ ok: false })

    db.smsOtp = smsOps()
    db.rows[0].twoFactorPhone = null
    expect(await sendSecondFactorSms(db, { pendingToken: first.pendingToken!, secret: SECRET, client })).toMatchObject({ ok: false })
    await expect(loginWithSecondFactor(db, { pendingToken: first.pendingToken!, code: '424242', method: 'sms', secret: SECRET, client })).rejects.toBeInstanceOf(TwoFactorCodeError)
  })
})
