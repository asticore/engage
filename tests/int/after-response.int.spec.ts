// @vitest-environment node
import { expect, it, vi } from 'vitest'

/** Like the real one: refuses to run when it is called without its context. */
class Context {
  kept: Promise<unknown>[] = []
  waitUntil(this: Context, work: Promise<unknown>) {
    if (!(this instanceof Context)) throw new TypeError('Illegal invocation')
    this.kept.push(work)
  }
}
const ctx = new Context()
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: async () => ({ ctx }) }))

it('keeps the request open for work done after the response', async () => {
  const { after } = await import('@/features/webhooks/after')
  const work = Promise.resolve('done')
  after(work)
  await vi.waitFor(() => expect(ctx.kept).toEqual([work]))
})
