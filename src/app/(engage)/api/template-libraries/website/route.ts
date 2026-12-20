import { findLibraryItem } from '@/features/templateLibraries/list'
import { libraryJson, libraryUseAccess, storeEngine } from '@/features/templateLibraries/server'
import { loadWebsite } from '@/features/templateLibraries/websiteServer'
import { SLUG_RE } from '@/features/templateRepos/manifest'

export const dynamic = 'force-dynamic'

/**
 * GET /api/template-libraries/website?library=<id>&item=<slug>
 * The pages of a full-website example (names, paths and blocks, for the preview) and the colour schemes the
 * library offers. Read only, so anyone who can use templates may call it.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const access = await libraryUseAccess()
    if (!access.ok) return access.response
    const params = new URL(request.url).searchParams
    const slug = params.get('item') ?? ''
    if (!SLUG_RE.test(slug)) return libraryJson({ ok: false, error: 'That item name is not valid.' }, 400)
    const found = await findLibraryItem(storeEngine(access.context), params.get('library') ?? '')
    if (!found.ok) return libraryJson({ ok: false, error: found.error }, found.status)
    const item = found.manifestItems.find((candidate) => candidate.slug === slug)
    if (!item || !found.row.config) return libraryJson({ ok: false, error: 'That item is not in this library.' }, 404)
    if (item.type !== 'website') return libraryJson({ ok: false, error: 'That item is not a full website.' }, 400)
    const loaded = await loadWebsite(found.row.config, item.file, found.token)
    if (!loaded.ok) return libraryJson({ ok: false, error: loaded.error }, loaded.status)
    return libraryJson({
      ok: true,
      title: item.title,
      style: loaded.kit.style,
      pages: loaded.kit.pages,
      schemes: loaded.schemes.map((s) => ({ id: s.id, label: s.label, theme: s.theme, colors: s.colors })),
    })
  } catch (error) {
    console.error('template-libraries website error:', error instanceof Error ? error.name : 'unknown')
    return libraryJson({ ok: false, error: 'The website could not be loaded.' }, 500)
  }
}
