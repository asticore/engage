// @vitest-environment node
// Setup wizard store against a real migrated D1: an open run saves, a finished run is locked for good.
import { expect, it, vi } from 'vitest'

vi.mock('@/cms/db/d1Binding', async () => {
  const { getPlatformProxy } = await import('wrangler')
  const proxy = await getPlatformProxy<{ D1: D1Database }>({ persist: false })
  return { resolveD1Binding: async (): Promise<D1Database> => proxy.env.D1 }
})

it('saves while open, completes only when every step is done, then refuses all changes', async () => {
  const { getEngine } = await import('@/lib/engine')
  const { initialise } = await import('@/migrations/ensureInitialised')
  await initialise(await getEngine())
  const { SITE_STEPS } = await import('@/features/setup/wizard')
  const { completeSetup, readSetup, saveSetup } = await import('@/features/setup/wizardStore')
  const scope = 'new-site.example.com'

  expect(await readSetup(scope)).toBeNull()
  expect(await saveSetup(scope, { company: { name: 'A' } })).toBe(true)
  expect(await completeSetup(scope)).toBe(false) // steps not done
  expect(await saveSetup(scope, { company: { name: 'B' }, done: [...SITE_STEPS] })).toBe(true)
  expect(await completeSetup(scope)).toBe(true)
  expect((await readSetup(scope))?.status).toBe('complete')
  expect(await saveSetup(scope, { company: { name: 'C' } })).toBe(false) // locked
  expect(await completeSetup(scope)).toBe(false)
  expect((await readSetup(scope))?.state.company).toEqual({ name: 'B' })
}, 120000)
