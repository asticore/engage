import { libraryJson, libraryUseAccess, storeEngine } from '@/features/templateLibraries/server'
import { listLibraries } from '@/features/templateLibraries/list'
import { readLibraryState } from '@/features/templateLibraries/store'
import { siteLook, type SiteLook } from '@/features/templateLibraries/siteLook'

export const dynamic = 'force-dynamic'

/** GET /api/template-libraries[?fresh=1]: every enabled library and its items. Anyone who can use templates. */
export async function GET(request: Request): Promise<Response> {
  try {
    const access = await libraryUseAccess()
    if (!access.ok) return access.response
    const fresh = new URL(request.url).searchParams.get('fresh') === '1'
    const listing = await listLibraries(storeEngine(access.context), { fresh })
    const canManage = access.context.isAdmin === true
    // Only administrators learn whether a token is saved; the token itself is never sent to the browser.
    const hasToken = canManage ? Boolean((await readLibraryState(storeEngine(access.context))).token) : undefined
    // The site's own colours decide which pictures of the examples are shown (light, dark or both).
    let look: SiteLook | null = null
    try {
      const { loadThemeStyles } = await import('@/features/themeStyles/store')
      look = siteLook((await loadThemeStyles()).styles.colours)
    } catch {
      look = null
    }
    return libraryJson({ ok: true, ...listing, canManage, hasToken, look })
  } catch (error) {
    console.error('template-libraries GET error:', error instanceof Error ? error.name : 'unknown')
    return libraryJson({ ok: false, error: 'The template libraries could not be loaded.' }, 500)
  }
}
