import { beforeEach, describe, expect, it, vi } from 'vitest'

let stamp = { n: 1, u: 'a', i: 1, l: 5 }
const stampQuery = vi.fn(async () => [stamp])
vi.mock('@/cms/db/connect', () => ({ getDb: async () => ({ all: stampQuery }) }))
const find = vi.fn(async () => ({ docs: [{ id: 1, locale: 'fr', sourceKind: 'collection', sourceId: 'pages:1', fieldPath: 'title', value: 'Bonjour' }] }))
vi.mock('@/lib/engine', () => ({ getEngine: async () => ({ find }) }))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(fn: T) => fn }))

import { loadLocaleRows, resetLocaleRowsMemo } from '@/features/multilingual/localeRows'

describe('loadLocaleRows across requests', () => {
  beforeEach(() => {
    resetLocaleRowsMemo()
    stamp = { n: 1, u: 'a', i: 1, l: 5 }
    find.mockClear()
    stampQuery.mockClear()
  })
  it('reads the rows once while the table stamp is unchanged', async () => {
    const first = await loadLocaleRows('fr')
    first.pop()
    const second = await loadLocaleRows('fr')
    expect(find).toHaveBeenCalledTimes(2) // documents + globals, first call only
    expect(second).toHaveLength(2)
  })
  it('reads again after any change to the table', async () => {
    await loadLocaleRows('fr')
    stamp = { n: 1, u: 'b', i: 1, l: 5 }
    await loadLocaleRows('fr')
    expect(find).toHaveBeenCalledTimes(4)
  })
  it('keeps one set per language', async () => {
    await loadLocaleRows('fr')
    await loadLocaleRows('de')
    await loadLocaleRows('fr')
    expect(find).toHaveBeenCalledTimes(4)
  })
})
