/**
 * Admin screens that also exist as static files (public/admin-static). The static
 * screens load the person's language from /admin-static/strings/<locale>.json
 * (written by scripts/gen-static-strings.mjs); text without a translation shows in English.
 */
const STATIC_SCREEN_PATHS: Record<string, string> = {
  '/cache-tools': '/admin-static/cache-tools',
  '/find-replace': '/admin-static/find-replace',
  '/categories': '/admin-static/categories',
  '/email-testing': '/admin-static/email-testing',
  '/site-health': '/admin-static/site-health',
  '/seo-audit': '/admin-static/seo-audit',
}

/** The static address for an admin-relative path, or null when the screen has no static version. */
export function staticScreenHref(path: string | undefined): string | null {
  return path === undefined ? null : (STATIC_SCREEN_PATHS[path] ?? null)
}
