import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getDb, getPasswordHash, getAccessRule } = vi.hoisted(() => ({
  getDb: vi.fn(),
  getPasswordHash: vi.fn(),
  getAccessRule: vi.fn(),
}))

vi.mock('@/features/organizations/visibility', () => ({ orgGateLocked: async (): Promise<boolean> => false }))
vi.mock('@/cms/db/connect', () => ({ getDb }))
vi.mock('@/cms/db/contentPasswords', () => ({ getPasswordHash }))
vi.mock('@/cms/db/passwordGroups', () => ({ getAccessRule, getGroup: vi.fn(), consumeGroupUse: vi.fn() }))

import { getPasswordGateState } from '@/features/visibility/gate'

const cookies = { get: (): undefined => undefined } as never
const listing = (rows: unknown[] | Error) => ({ all: async (): Promise<unknown[]> => (rows instanceof Error ? Promise.reject(rows) : rows) })

describe('gate shortcut from the protected list', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.ENGAGE_SECRET = 'test-secret'
    getPasswordHash.mockResolvedValue(null)
    getAccessRule.mockResolvedValue(null)
  })

  it('answers open for a page that is not on the list, without per-document reads', async () => {
    getDb.mockResolvedValue(listing([{ collection: 'pages', doc_id: 7 }]))
    expect(await getPasswordGateState({ collection: 'pages', id: 8, cookies })).toBe('open')
    expect(getPasswordHash).not.toHaveBeenCalled()
  })

  it('runs the full check for a page on the list, and keeps it locked', async () => {
    getDb.mockResolvedValue(listing([{ collection: 'pages', doc_id: 7 }]))
    getPasswordHash.mockResolvedValue('abcdefabcdefabcdefabcdef')
    expect(await getPasswordGateState({ collection: 'pages', id: 7, cookies })).toBe('locked')
    expect(getPasswordHash).toHaveBeenCalled()
  })

  it('does not mix up collections that share an id', async () => {
    getDb.mockResolvedValue(listing([{ collection: 'products', doc_id: 7 }]))
    getPasswordHash.mockResolvedValue('abcdefabcdefabcdefabcdef')
    expect(await getPasswordGateState({ collection: 'pages', id: 7, cookies })).toBe('open')
    expect(await getPasswordGateState({ collection: 'products', id: 7, cookies })).toBe('locked')
  })

  it('falls back to the full check when the list cannot be read', async () => {
    getDb.mockResolvedValue(listing(new Error('d1 down')))
    getPasswordHash.mockResolvedValue('abcdefabcdefabcdefabcdef')
    expect(await getPasswordGateState({ collection: 'pages', id: 9, cookies })).toBe('locked')
    expect(getPasswordHash).toHaveBeenCalled()
  })

  it('falls back to the full check when the list is too long', async () => {
    getDb.mockResolvedValue(listing(Array.from({ length: 5001 }, (_, i) => ({ collection: 'pages', doc_id: i + 100 }))))
    getPasswordHash.mockResolvedValue('abcdefabcdefabcdefabcdef')
    expect(await getPasswordGateState({ collection: 'pages', id: 1, cookies })).toBe('locked')
  })
})
