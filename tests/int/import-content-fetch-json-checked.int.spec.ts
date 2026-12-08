import { describe, expect, it, vi } from 'vitest'

import { ImportError } from '@/features/dam/importUrl'
import { fetchJsonChecked, MAX_REDIRECTS } from '@/features/importContent/fetchJsonChecked'

const PUBLIC_ADDRESS = ['93.184.216.34']

const json = (body: unknown, init: ResponseInit = {}): Response => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init })
const redirect = (location: string, status = 302): Response => new Response(null, { status, headers: { location } })

/** A fetch double that answers the queued responses in order and records each requested URL. */
function queue(responses: Response[]) {
  const calls: string[] = []
  const fetchImpl = vi.fn(async (input: string | URL | Request) => {
    calls.push(String(input))
    const next = responses.shift()
    if (!next) throw new Error('no more responses queued')
    return next
  }) as unknown as typeof fetch
  return { fetchImpl, calls }
}

const resolveTo = (addresses: string[]) => vi.fn(async (_host: string) => addresses)

const start = new URL('https://wp.example.com/wp-json/wp/v2/posts')

describe('fetchJsonChecked (site import reads)', () => {
  it('returns the parsed JSON of a direct answer and checks the host first', async () => {
    const { fetchImpl, calls } = queue([json([{ id: 1 }])])
    const resolveHost = resolveTo(PUBLIC_ADDRESS)
    const body = await fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost })
    expect(body).toEqual([{ id: 1 }])
    expect(calls).toEqual([start.href])
    expect(resolveHost).toHaveBeenCalledWith('wp.example.com')
  })

  it('follows a redirect to another public host and checks that hop too', async () => {
    const { fetchImpl, calls } = queue([redirect('https://other.example.net/api'), json({ ok: true })])
    const resolveHost = resolveTo(PUBLIC_ADDRESS)
    const body = await fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost })
    expect(body).toEqual({ ok: true })
    expect(calls).toEqual([start.href, 'https://other.example.net/api'])
    expect(resolveHost.mock.calls.map((c) => c[0])).toEqual(['wp.example.com', 'other.example.net'])
  })

  it('refuses a redirect to a private literal address without contacting it', async () => {
    const { fetchImpl, calls } = queue([redirect('https://10.0.0.5/wp-json/wp/v2/posts'), json([])])
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).rejects.toBeInstanceOf(ImportError)
    expect(calls).toEqual([start.href])
  })

  it('refuses a redirect to a host name that resolves to a private address', async () => {
    const { fetchImpl, calls } = queue([redirect('https://internal.example.net/x'), json([])])
    const resolveHost = vi.fn(async (host: string) => (host === 'internal.example.net' ? ['10.0.0.5'] : PUBLIC_ADDRESS))
    const error = await fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ImportError)
    expect((error as ImportError).status).toBe(400)
    expect(calls).toEqual([start.href])
  })

  it('refuses a redirect to plain http', async () => {
    const { fetchImpl, calls } = queue([redirect('http://other.example.net/x'), json([])])
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).rejects.toBeInstanceOf(ImportError)
    expect(calls).toEqual([start.href])
  })

  it('stops after the redirect limit', async () => {
    const loop = Array.from({ length: MAX_REDIRECTS + 2 }, () => redirect('https://loop.example.net/again'))
    const { fetchImpl, calls } = queue(loop)
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).rejects.toThrow('redirected too many times')
    expect(calls).toHaveLength(MAX_REDIRECTS + 1)
  })

  it('refuses a declared body larger than the cap before reading it', async () => {
    const { fetchImpl } = queue([new Response('[]', { status: 200, headers: { 'content-length': '2048' } })])
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).rejects.toMatchObject({ status: 413 })
  })

  it('stops a streamed body that passes the cap, even with no Content-Length', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(600))
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk)
        controller.enqueue(chunk)
        controller.enqueue(chunk)
        controller.close()
      },
    })
    const { fetchImpl } = queue([new Response(stream, { status: 200 })])
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).rejects.toMatchObject({ status: 413 })
  })

  it('accepts a streamed body under the cap', async () => {
    const bytes = new TextEncoder().encode('[{"id":2}]')
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes)
        controller.close()
      },
    })
    const { fetchImpl } = queue([new Response(stream, { status: 200 })])
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).resolves.toEqual([{ id: 2 }])
  })

  it('reports a non-OK answer with its status', async () => {
    const { fetchImpl } = queue([new Response('nope', { status: 404 })])
    await expect(fetchJsonChecked(start, { maxBytes: 1024, timeoutMs: 5000, fetchImpl, resolveHost: resolveTo(PUBLIC_ADDRESS) })).rejects.toThrow('HTTP 404')
  })
})
