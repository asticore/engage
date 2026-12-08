import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { isBypassed } from '@/features/site/maintenance'
import { decryptJson, encryptJson } from '@/features/settingsTransfer/crypto'
import { hashPassword, needsRehash, verifyPassword } from '@/features/visibility/password'

describe('audit 5: crypto hardening', () => {
  const saved = process.env.ENGAGE_SECRET
  beforeEach(() => {
    process.env.ENGAGE_SECRET = 'test-secret-test-secret-test-secret-1234'
  })
  afterEach(() => {
    if (saved === undefined) Reflect.deleteProperty(process.env, 'ENGAGE_SECRET')
    else process.env.ENGAGE_SECRET = saved
  })

  it('content passwords hash at 600,000 rounds and old 100,000 hashes are still read', async () => {
    const fresh = await hashPassword('hunter2-hunter2')
    expect(fresh.startsWith('pbkdf2$600000$')).toBe(true)
    expect(needsRehash(fresh)).toBe(false)
    expect(await verifyPassword('hunter2-hunter2', fresh)).toBe(true)
    expect(await verifyPassword('wrong', fresh)).toBe(false)
    const salt = fresh.split('$')[2]
    expect(needsRehash(`pbkdf2$100000$${salt}$x`)).toBe(true)
    expect(await verifyPassword('x', `pbkdf2$5$${salt}$x`)).toBe(false)
  })

  it('settings export uses 600,000 rounds and records the count', async () => {
    const envelope = await encryptJson({ a: 1 }, 'pw-pw-pw-pw')
    expect(envelope.i).toBe(600_000)
    expect(await decryptJson(envelope, 'pw-pw-pw-pw')).toEqual({ a: 1 })
    await expect(decryptJson(envelope, 'nope')).rejects.toThrow()
  })

  it('maintenance bypass needs the matching cookie and refuses a missing one', () => {
    const token = 'a'.repeat(24)
    expect(isBypassed({ cookie: token, token, isAdmin: false, allowAdmins: false })).toBe(true)
    expect(isBypassed({ cookie: 'b'.repeat(24), token, isAdmin: false, allowAdmins: false })).toBe(false)
    expect(isBypassed({ cookie: null, token, isAdmin: false, allowAdmins: false })).toBe(false)
  })
})
