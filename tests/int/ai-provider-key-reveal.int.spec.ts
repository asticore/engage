import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const who = vi.hoisted(() => ({ admin: true }))
vi.mock('@/admin/auth', () => ({ getAdminContext: async () => ({ user: { id: 1 } }), isAdminUser: () => who.admin }))
vi.mock('@/features/forms/origin', () => ({ adminRequestRefusal: (): null => null }))
vi.mock('@/features/security/rateLimit', () => ({ clientKey: () => 'k', hit: () => ({ limited: false }) }))
vi.mock('@/features/ai/keys', () => ({ readAiKey: async () => 'saved-key' }))
vi.mock('@/features/ai/providerStore', () => ({ readProviderConfig: async () => ({ preferred: '', models: {}, urls: {} }), safeUrl: () => '', saveProviderConfig: vi.fn(), saveProviderKey: vi.fn() }))
vi.mock('@/lib/engine', () => ({ getEngine: vi.fn() }))

const reveal = async () => {
  const { POST } = await import('@/app/(engage)/api/admin-ai-providers/route')
  return POST(new NextRequest('https://x.test/api/admin-ai-providers', { method: 'POST', body: JSON.stringify({ provider: 'gemini', reveal: true }) }))
}

describe('viewing a saved AI key', () => {
  it('gives an admin the key, uncached, and changes nothing', async () => {
    const res = await reveal()
    expect(await res.json()).toEqual({ key: 'saved-key' })
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    const store = await import('@/features/ai/providerStore')
    expect(store.saveProviderKey).not.toHaveBeenCalled()
    expect(store.saveProviderConfig).not.toHaveBeenCalled()
  })

  it('refuses anyone else', async () => {
    who.admin = false
    const res = await reveal()
    expect(res.status).toBe(401)
    expect(await res.text()).not.toContain('saved-key')
  })
})
