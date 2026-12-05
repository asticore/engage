/**
 * Next.js sends a background request (`?_rsc=...` with the `Next-Router-Prefetch` header) for every
 * internal link in view. On this site each one is a full server render, and one page view starts about
 * ten of them (measured on the live home page: 0.3 to 3.4 s each). That is most of the CPU the Worker
 * spends, and the Workers Free plan allows 10 ms per request.
 *
 * The Worker answers these with an empty 204. Next.js then treats the link as not prefetched and loads
 * the target as a normal page on click, which the edge page cache and the R2 snapshot serve cheaply.
 * The admin keeps its prefetching so its screens still switch without a reload.
 */
const KEEP_PREFETCH = /^\/(?:admin|api)(?:\/|$)/i

export function isDroppablePrefetch(method: string, pathname: string, headers: { get(name: string): string | null }): boolean {
  if (method !== 'GET') return false
  if (!headers.get('next-router-prefetch')) return false
  return !KEEP_PREFETCH.test(pathname)
}

export function prefetchSkippedResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'public, max-age=300', Vary: 'RSC, Next-Router-Prefetch, Next-Router-State-Tree', 'x-edge-cache': 'PREFETCH-SKIPPED' },
  })
}
