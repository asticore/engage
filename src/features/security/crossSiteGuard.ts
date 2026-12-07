/**
 * One place that refuses cross-site writes to the admin API.
 *
 * About 60 admin routes change data on the strength of the session cookie alone. The cookie is SameSite=Lax,
 * which already stops most cross-site posts, but a route that forgot its own origin check would be one
 * mistake away from CSRF. This guard runs in the middleware, before any route: a browser always sends
 * Sec-Fetch-Site (and usually Origin) on a write, so a write that names another site is refused.
 * Requests with neither header (a script, a CI job, curl) carry no browser session to borrow and pass.
 */

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** True for a write to an admin API route that a browser marks as coming from another site. */
export function isCrossSiteAdminWrite(method: string, url: string, headers: { get(name: string): string | null }): boolean {
  if (!WRITE_METHODS.has(method.toUpperCase())) return false
  let target: URL
  try {
    target = new URL(url)
  } catch {
    return false
  }
  if (!target.pathname.startsWith('/api/admin-')) return false

  if ((headers.get('sec-fetch-site') || '').toLowerCase() === 'cross-site') return true
  const origin = headers.get('origin')
  if (origin && origin !== target.origin) return true
  return false
}
