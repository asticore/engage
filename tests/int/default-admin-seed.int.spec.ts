import { afterEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD, seedDefaultAdmin, startAdminPassword } from '@/features/security/defaultAdmin'

const fakeEngine = (totalDocs = 0) => {
  const create = vi.fn(async () => ({ id: 1 }))
  const engine = { find: vi.fn(async () => ({ totalDocs })), create, logger: { info: vi.fn(), warn: vi.fn() } }
  return { engine: engine as never, create, logger: engine.logger }
}

describe('start admin seed', () => {
  const original = process.env.START_ADMIN_PASSWORD
  afterEach(() => {
    if (original === undefined) delete process.env.START_ADMIN_PASSWORD
    else process.env.START_ADMIN_PASSWORD = original
  })

  it('uses the configured start password', async () => {
    process.env.START_ADMIN_PASSWORD = 'a-start-password-from-the-build-log'
    const { engine, create, logger } = fakeEngine()
    await seedDefaultAdmin(engine)
    const data = (create.mock.calls[0] as unknown as [{ data: { email: string; password: string } }])[0].data
    expect(data.email).toBe(DEFAULT_ADMIN_EMAIL)
    expect(data.password).toBe('a-start-password-from-the-build-log')
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('never seeds the retired public password, even when it is configured', async () => {
    process.env.START_ADMIN_PASSWORD = DEFAULT_ADMIN_PASSWORD
    expect(startAdminPassword().password).not.toBe(DEFAULT_ADMIN_PASSWORD)
    delete process.env.START_ADMIN_PASSWORD
    const first = startAdminPassword()
    expect(first.configured).toBe(false)
    expect(first.password).not.toBe(DEFAULT_ADMIN_PASSWORD)
    expect(first.password.length).toBeGreaterThanOrEqual(32)
    expect(startAdminPassword().password).not.toBe(first.password)
  })

  it('ignores a too-short configured value and warns', async () => {
    process.env.START_ADMIN_PASSWORD = 'short'
    const { engine, create, logger } = fakeEngine()
    await seedDefaultAdmin(engine)
    const data = (create.mock.calls[0] as unknown as [{ data: { password: string } }])[0].data
    expect(data.password).not.toBe('short')
    expect(logger.warn).toHaveBeenCalledOnce()
  })

  it('seeds nothing when users already exist', async () => {
    const { engine, create } = fakeEngine(3)
    await seedDefaultAdmin(engine)
    expect(create).not.toHaveBeenCalled()
  })
})
