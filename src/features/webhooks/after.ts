import { getCloudflareContext } from '@opennextjs/cloudflare'

/**
 * Runs work after the response is sent, where the platform allows it (waitUntil), otherwise right
 * away. Never rejects. Same pattern as the IndexNow hook (src/features/seo/indexNowHook.ts).
 */
export const after = (work: Promise<unknown>): void => {
  void getCloudflareContext({ async: true })
    .then(({ ctx }) => {
      // Called as a method: Workers' waitUntil throws "Illegal invocation" when detached from ctx.
      const worker = ctx as { waitUntil?: (promise: Promise<unknown>) => void } | undefined
      if (typeof worker?.waitUntil === 'function') worker.waitUntil(work)
      else void work
    })
    .catch(() => {
      void work
    })
}
