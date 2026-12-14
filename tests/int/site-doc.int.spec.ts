import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
const bucket = {
  get: async (key: string): Promise<{ text: () => Promise<string> } | null> => (store.has(key) ? { text: async () => store.get(key) as string } : null),
  put: async (key: string, value: string): Promise<void> => void store.set(key, value),
  delete: async (keys: string | string[]): Promise<void> => void [keys].flat().forEach((key) => store.delete(key)),
  list: async (): Promise<{ objects: { key: string }[]; truncated: boolean }> => ({ objects: [], truncated: false }),
}
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: async () => ({ env: { R2: bucket } }) }))

import { SITE_DOC_KEY, SITE_DOC_MAX_AGE_SECONDS, deleteSiteDoc, readSiteDoc, writeSiteDoc } from '@/features/speed/siteDoc'

const doc = { settings: { id: 1 }, header: null, footer: null, shopSettings: null } as never

describe('site-wide snapshot document', () => {
  beforeEach(() => store.clear())

  it('reads back what was written', async () => {
    await writeSiteDoc(doc, 1000)
    expect(await readSiteDoc(1001)).toEqual(doc)
  })

  it('ignores a copy past the age limit', async () => {
    await writeSiteDoc(doc, 1000)
    expect(await readSiteDoc(1000 + SITE_DOC_MAX_AGE_SECONDS + 1)).toBeNull()
  })

  it('is gone after delete, and never stores empty settings', async () => {
    await writeSiteDoc(doc, 1000)
    await deleteSiteDoc()
    expect(store.has(SITE_DOC_KEY)).toBe(false)
    await writeSiteDoc({ ...(doc as object), settings: null } as never, 1000)
    expect(store.size).toBe(0)
  })
})

describe('named data documents', () => {
  beforeEach(() => store.clear())

  it('keeps the page list under its own key and checks the shape on read', async () => {
    const { PAGES_DOC_KEY, readDataDoc, writeDataDoc } = await import('@/features/speed/siteDoc')
    await writeDataDoc(PAGES_DOC_KEY, [{ id: 1 }], 1000)
    expect(PAGES_DOC_KEY.endsWith('/data/pages.json')).toBe(true)
    expect(await readDataDoc(PAGES_DOC_KEY, Array.isArray, 1001)).toEqual([{ id: 1 }])
    expect(await readDataDoc(PAGES_DOC_KEY, (doc: unknown) => typeof doc === 'string', 1001)).toBeNull()
  })
})

describe('cachedDataDoc', () => {
  beforeEach(() => store.clear())

  it('shares the stored copy with signed-in requests too', async () => {
    vi.doMock('@/features/speed/renderMemo', () => ({ isAnonymousRequest: async (): Promise<boolean> => false }))
    vi.resetModules()
    const { cachedDataDoc } = await import('@/features/speed/siteDoc')
    const load = vi.fn(async () => ({ a: 1 }))
    expect(await cachedDataDoc('_eg-page-snapshots/data/x.json', () => true, load)).toEqual({ a: 1 })
    expect(await cachedDataDoc('_eg-page-snapshots/data/x.json', () => true, load)).toEqual({ a: 1 })
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('stores for anonymous visitors, reads the stored copy next time, and skips invalid results', async () => {
    vi.doMock('@/features/speed/renderMemo', () => ({ isAnonymousRequest: async (): Promise<boolean> => true }))
    vi.resetModules()
    const { cachedDataDoc } = await import('@/features/speed/siteDoc')
    const load = vi.fn(async () => ({ a: 1 }))
    const key = '_eg-page-snapshots/data/y.json'
    await cachedDataDoc(key, () => true, load)
    await cachedDataDoc(key, () => true, load)
    expect(load).toHaveBeenCalledTimes(1)
    await cachedDataDoc('_eg-page-snapshots/data/z.json', () => false, load)
    expect(store.has('_eg-page-snapshots/data/z.json')).toBe(false)
  })
})
