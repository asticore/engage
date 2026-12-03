import { beforeEach, describe, expect, it, vi } from 'vitest'

let cookieNames: string[] = []
vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => cookieNames.map((name) => ({ name, value: '1' })) }),
}))
let settingsOk = true
const findGlobal = vi.fn(async ({ slug }: { slug: string }) => {
  if (slug === 'site-settings' && !settingsOk) throw new Error('d1 down')
  return { slug }
})
vi.mock('@/lib/engine', () => ({ getEngine: async () => ({ findGlobal }) }))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(fn: T) => fn }))

import { publishEpoch } from '@/features/speed/epochState'
import { resetRenderMemo } from '@/features/speed/renderMemo'
import { getSiteSnapshot } from '@/features/speed/siteSnapshot'

describe('getSiteSnapshot across requests', () => {
  beforeEach(() => {
    resetRenderMemo()
    publishEpoch(1)
    cookieNames = []
    settingsOk = true
    findGlobal.mockClear()
  })
  it('reads the four globals once per epoch for anonymous visitors', async () => {
    await getSiteSnapshot()
    await getSiteSnapshot()
    expect(findGlobal).toHaveBeenCalledTimes(4)
    publishEpoch(2)
    await getSiteSnapshot()
    expect(findGlobal).toHaveBeenCalledTimes(8)
  })
  it('reads fresh for signed-in visitors', async () => {
    cookieNames = ['engage-token']
    await getSiteSnapshot()
    await getSiteSnapshot()
    expect(findGlobal).toHaveBeenCalledTimes(8)
  })
  it('does not keep a failed read', async () => {
    settingsOk = false
    expect((await getSiteSnapshot()).settings).toBeNull()
    settingsOk = true
    expect((await getSiteSnapshot()).settings).toEqual({ slug: 'site-settings' })
  })
})
