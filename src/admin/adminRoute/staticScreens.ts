/**
 * Admin screens that also exist as static files (public/admin-static). The
 * static versions are English only, so links use them only when the admin
 * interface language is English; every other language keeps the server screen.
 */
const STATIC_SCREEN_PATHS: Record<string, string> = {
  '/cache-tools': '/admin-static/cache-tools',
  '/find-replace': '/admin-static/find-replace',
  '/categories': '/admin-static/categories',
  '/email-testing': '/admin-static/email-testing',
  '/site-health': '/admin-static/site-health',
}

/** The static address for an admin-relative path, or null when there is none or the language is not English. */
export function staticScreenHref(path: string | undefined, locale: string): string | null {
  if (locale !== 'en' || path === undefined) return null
  return STATIC_SCREEN_PATHS[path] ?? null
}
