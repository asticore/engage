// @vitest-environment node
import React from 'react'
import { expect, it, vi } from 'vitest'

// Its own in-memory D1, so no other spec sharing the local database can lock it or leave rows behind.
vi.mock('@/cms/db/d1Binding', async () => {
  const { getPlatformProxy } = await import('wrangler')
  const proxy = await getPlatformProxy<{ D1: D1Database }>({ persist: false })
  return { resolveD1Binding: async (): Promise<D1Database> => proxy.env.D1 }
})

vi.mock('next/headers', () => ({
  headers: async (): Promise<Headers> => new Headers({ host: 'localhost:3000' }),
  cookies: async (): Promise<{ get: () => undefined; getAll: () => unknown[]; has: () => boolean }> => ({ get: () => undefined, getAll: () => [], has: () => false }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  notFound: () => { throw new Error('NEXT_NOT_FOUND') },
  redirect: (u: string) => { throw new Error('NEXT_REDIRECT ' + u) },
}))
const errors: unknown[] = []

async function html(node: React.ReactNode) {
  const { renderToReadableStream } = await import('react-dom/server')
  const stream = await renderToReadableStream(node as React.ReactElement, { onError: (e) => {
    errors.push(e)
  } })
  await stream.allReady
  return await new Response(stream).text()
}

// A fresh install's first requests: seed completes, then the home page and the 404 page render inside the layout.
it('render', async () => {
  const { getEngine } = await import('@/lib/engine')
  const { initialise } = await import('@/migrations/ensureInitialised')
  await initialise(await getEngine())
  const Layout = (await import('@/app/(frontend)/layout')).default
  const Home = (await import('@/app/(frontend)/page')).default
  const NotFound = (await import('@/app/(frontend)/not-found')).default
  const { resolveD1Binding } = await import('@/cms/db/connect')
  const db = await resolveD1Binding()
  const count = async (t: string) => ((await db.prepare(`SELECT COUNT(*) n FROM ${t}`).first()) as { n: number }).n
  // The first-run seed must finish on a fresh install (Forms, Blog and other sections off): Home exists and no seed error is logged.
  expect(await count('eg_pages')).toBeGreaterThan(0)
  expect(await count('eg_error_log')).toBe(0)
  for (const [name, child] of [['home', async () => Home({ searchParams: Promise.resolve({}) })], ['404', async () => NotFound()]] as const) {
    const body = await child()
    const out = await html(await Layout({ children: body }))
    expect(errors, name).toEqual([])
    expect(out.length, name).toBeGreaterThan(1000)
  }
}, 600000)
