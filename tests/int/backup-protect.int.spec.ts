import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { isSensitiveColumn, protectValue, unprotectValue } from '@/features/backups/export/protect'

describe('backup value protection', () => {
  const saved = process.env.ENGAGE_SECRET
  beforeEach(() => {
    process.env.ENGAGE_SECRET = 'first-secret-for-tests'
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.ENGAGE_SECRET
    else process.env.ENGAGE_SECRET = saved
  })

  it('picks hash, salt, secret and token columns only', () => {
    for (const name of ['hash', 'salt', 'two_factor_secret', 'two_factor_backup_hashes', 'reset_password_token']) expect(isSensitiveColumn(name)).toBe(true)
    for (const name of ['email', 'title', 'hashtag_text', 'tokens_used_count']) expect(isSensitiveColumn(name)).toBe(false)
  })

  it('round trips a hash and never writes it in the clear', () => {
    const stored = protectValue('hash', 'abc123hashvalue') as string
    expect(stored.startsWith('bk:v1:')).toBe(true)
    expect(stored).not.toContain('abc123hashvalue')
    expect(unprotectValue('hash', stored)).toBe('abc123hashvalue')
  })

  it('protects a value that is already field-encrypted and restores it unchanged', () => {
    const already = 'enc:v1:aa:bb:cc'
    expect(unprotectValue('two_factor_secret', protectValue('two_factor_secret', already))).toBe(already)
  })

  it('leaves other columns, empty values and old unmarked backups alone', () => {
    expect(protectValue('email', 'a@b.c')).toBe('a@b.c')
    expect(protectValue('hash', '')).toBe('')
    expect(protectValue('hash', null)).toBe(null)
    expect(unprotectValue('hash', 'plainoldhash')).toBe('plainoldhash')
  })

  it('refuses to restore under a different ENGAGE_SECRET', () => {
    const stored = protectValue('hash', 'abc') as string
    process.env.ENGAGE_SECRET = 'a-different-secret'
    expect(() => unprotectValue('hash', stored)).toThrow(/ENGAGE_SECRET/)
  })

  it('refuses to back up sensitive values when ENGAGE_SECRET is unset', () => {
    delete process.env.ENGAGE_SECRET
    expect(() => protectValue('hash', 'abc')).toThrow(/ENGAGE_SECRET/)
  })
})
