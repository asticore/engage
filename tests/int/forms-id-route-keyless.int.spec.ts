import { describe, expect, it, vi } from 'vitest'

const catchAllGet = vi.fn(async () => new Response('{"id":4}', { status: 200 }))
vi.mock('@/app/(engage)/api/[...slug]/route', () => ({ GET: catchAllGet, PATCH: vi.fn(), POST: vi.fn(), DELETE: vi.fn(), PUT: vi.fn() }))
vi.mock('@/lib/engine', () => ({ getEngine: vi.fn(async () => ({})) }))

describe('GET /api/forms/:id', () => {
  it('sends a keyless read (the signed-in builder) to the REST route instead of answering 401', async () => {
    const { GET } = await import('@/app/(engage)/api/forms/[id]/route')
    const res = await GET(new Request('https://x.test/api/forms/4?depth=0'), { params: Promise.resolve({ id: '4' }) })
    expect(res.status).toBe(200)
    expect(catchAllGet).toHaveBeenCalledTimes(1)
    const call = catchAllGet.mock.calls[0] as unknown as [Request, { params: Promise<{ slug: string[] }> }]
    expect((await call[1].params).slug).toEqual(['forms', '4'])
  })
})
