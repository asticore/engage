import { findLibraryItem, pickThemeVariant } from '@/features/templateLibraries/list'
import { loadItemTemplate } from '@/features/templateLibraries/loader'
import { importItemPictures, libraryJson, libraryUseAccess } from '@/features/templateLibraries/server'
import { SLUG_RE } from '@/features/templateRepos/manifest'
import { applyParameters } from '@/features/templateRepos/parameters'
import { clientKey, hit } from '@/features/security/rateLimit'
import { storeEngine } from '@/features/templateLibraries/server'

export const dynamic = 'force-dynamic'

const RATE_LIMIT_PER_MINUTE = 30

/**
 * POST /api/template-libraries/use   { library: string, item: string, allowRawHtml?: boolean }
 *
 * Returns the item's tree for the visual editor to insert, with its pictures already in the media
 * gallery (reused when the same picture is there). The item is loaded again on the server.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const access = await libraryUseAccess()
    if (!access.ok) return access.response
    if (hit(`template-libraries-use:${clientKey(request)}`, RATE_LIMIT_PER_MINUTE).limited) {
      return libraryJson({ ok: false, error: 'Too many requests. Wait a minute and try again.' }, 429)
    }
    const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
    const slug = typeof body?.item === 'string' ? body.item : ''
    if (!SLUG_RE.test(slug)) return libraryJson({ ok: false, error: 'That item name is not valid.' }, 400)

    const found = await findLibraryItem(storeEngine(access.context), typeof body?.library === 'string' ? body.library : '')
    if (!found.ok) return libraryJson({ ok: false, error: found.error }, found.status)
    const chosen = found.manifestItems.find((candidate) => candidate.slug === slug)
    const prefer = body?.prefer === 'dark' || body?.prefer === 'light' ? body.prefer : ''
    const item = chosen ? pickThemeVariant(found.manifestItems, chosen, prefer) : chosen
    if (!item || !found.row.config) return libraryJson({ ok: false, error: 'That item is not in this library.' }, 404)

    const template = await loadItemTemplate(found.row.config, item, {}, found.token)
    if (!template.ok) return libraryJson({ ok: false, error: template.error }, 502)

    // An item that asks for inputs is not inserted until the form values arrive (defaults are used when the form is skipped).
    const parameters = template.value.parameters ?? []
    const values = body?.values && typeof body.values === 'object' && !Array.isArray(body.values) ? (body.values as Record<string, unknown>) : null
    if (parameters.length > 0 && !values) {
      return libraryJson({ ok: true, needsValues: true, parameters, title: item.title, slug: item.slug })
    }
    const filled = parameters.length > 0 ? { ...template.value, tree: applyParameters(template.value.tree, parameters, values ?? {}).tree } : template.value

    const imported = await importItemPictures(access.context, found.row.config, filled, `${found.row.url}#${item.file}`, body?.allowRawHtml === true)
    if (!imported.ok) return libraryJson({ ok: false, error: imported.error }, 422)
    return libraryJson({ ok: true, tree: imported.tree, title: item.title, slug: item.slug, kind: item.kind, saved: imported.saved, reused: imported.reused, themed: imported.themed })
  } catch (error) {
    console.error('template-libraries use error:', error instanceof Error ? error.name : 'unknown')
    return libraryJson({ ok: false, error: 'The template could not be added.' }, 500)
  }
}
