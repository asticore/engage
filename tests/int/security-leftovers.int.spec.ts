import { describe, expect, it, vi } from 'vitest'

import { copyMedia } from '@/features/backups/export/media'
import { deliver } from '@/features/forms/webhooks'

describe('form webhook DNS check', () => {
  const payload = { event: 'submission', deliveryId: 'd1' } as never
  it('refuses a host that resolves to a private address', async () => {
    const fetcher = vi.fn()
    const result = await deliver({ id: 'a', url: 'https://hooks.example.com/x' } as never, payload, 1, fetcher as never, undefined, async () => ['10.0.0.5'])
    expect(result.ok).toBe(false)
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('sends to a host that resolves to a public address', async () => {
    const fetcher = vi.fn(async () => new Response('', { status: 200 }))
    const result = await deliver({ id: 'a', url: 'https://hooks.example.com/x' } as never, payload, 1, fetcher as never, undefined, async () => ['93.184.216.34'])
    expect(result.ok).toBe(true)
  })
})

describe('backup media copy', () => {
  it('skips private form and quote uploads', async () => {
    const keys = ['media/a.jpg', 'form-uploads/f.pdf', 'quote-uploads/q.pdf']
    const bucket = {
      list: async () => ({ objects: keys.map((key) => ({ key, size: 1 })), truncated: false }),
      get: async () => ({ body: new Uint8Array([1]) }),
    }
    const put = vi.fn(async () => undefined)
    const result = await copyMedia(bucket as never, { put } as never, 'p')
    expect(result.objects).toBe(1)
    expect(put).toHaveBeenCalledTimes(1)
  })
})
