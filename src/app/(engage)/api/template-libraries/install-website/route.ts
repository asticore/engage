import { findLibraryItem } from '@/features/templateLibraries/list'
import { loadItemTemplate } from '@/features/templateLibraries/loader'
import { importItemPictures, libraryJson, librarySettingsAccess, recordLibraryAudit, slugFromTitle, storeEngine, uniquePageSlug } from '@/features/templateLibraries/server'
import { themeColoursFor } from '@/features/templateLibraries/website'
import { combinedTemplate, loadWebsite } from '@/features/templateLibraries/websiteServer'
import { SLUG_RE } from '@/features/templateRepos/manifest'
import { clientKey, hit } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const RATE_LIMIT_PER_MINUTE = 4

type PageDoc = { id: number | string; blocks?: unknown }

/**
 * POST /api/template-libraries/install-website   { library, item, scheme?: string, applyColours?: boolean }
 *
 * Administrators only. Builds a full-website example: every page becomes a draft page (an empty Home page is filled
 * in instead of adding a second one), pictures are saved to Media, and, when asked, the chosen colour scheme is
 * written to the site's theme colours. The pages use theme colours, so they follow it. Nothing goes live: the pages are drafts to review.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const access = await librarySettingsAccess()
    if (!access.ok) return access.response
    if (hit(`template-libraries-website:${clientKey(request)}`, RATE_LIMIT_PER_MINUTE).limited) {
      return libraryJson({ ok: false, error: 'Too many requests. Wait a minute and try again.' }, 429)
    }
    const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
    const slug = typeof body?.item === 'string' ? body.item : ''
    if (!SLUG_RE.test(slug)) return libraryJson({ ok: false, error: 'That item name is not valid.' }, 400)
    const schemeId = typeof body?.scheme === 'string' ? body.scheme : ''
    const applyColours = body?.applyColours === true

    const engine = storeEngine(access.context)
    const found = await findLibraryItem(engine, typeof body?.library === 'string' ? body.library : '')
    if (!found.ok) return libraryJson({ ok: false, error: found.error }, found.status)
    const item = found.manifestItems.find((candidate) => candidate.slug === slug)
    if (!item || !found.row.config) return libraryJson({ ok: false, error: 'That item is not in this library.' }, 404)
    if (item.type !== 'website') return libraryJson({ ok: false, error: 'That item is not a full website.' }, 400)

    const loaded = await loadWebsite(found.row.config, item.file, found.token)
    if (!loaded.ok) return libraryJson({ ok: false, error: loaded.error }, loaded.status)
    const { kit, schemes } = loaded

    // The pages follow the site's theme (see importItemPictures); the chosen scheme only changes the theme itself, when asked.
    const chosen = schemeId ? schemes.find((s) => s.id === schemeId) : undefined
    if (schemeId && !chosen) return libraryJson({ ok: false, error: 'That colour scheme is not in this library.' }, 400)
    const trees = kit.pages.map((page) => page.tree as unknown[])

    const imported = await importItemPictures(access.context, found.row.config, combinedTemplate(kit, trees), `${found.row.url}#${item.file}`, false)
    if (!imported.ok) return libraryJson({ ok: false, error: imported.error }, 422)
    const out = imported.tree as unknown[]
    let offset = 0
    const pageTrees = trees.map((tree) => {
      const slice = out.slice(offset, offset + tree.length)
      offset += tree.length
      return slice
    })

    const home = (await engine.find({ collection: 'pages', where: { isHomepage: { equals: true } }, limit: 1, depth: 0, draft: true, overrideAccess: true })).docs[0] as PageDoc | undefined
    const homeBlank = home !== undefined && (!Array.isArray(home.blocks) || home.blocks.length === 0)
    const created: Array<{ id: string; title: string; slug: string }> = []
    for (const [index, page] of kit.pages.entries()) {
      if (index === 0 && home && homeBlank) {
        await (engine as unknown as { update: (args: Record<string, unknown>) => Promise<unknown> }).update({
          collection: 'pages',
          id: home.id,
          data: { blocks: pageTrees[index], _status: 'draft' },
          overrideAccess: true,
        })
        created.push({ id: String(home.id), title: page.title, slug: 'home' })
        continue
      }
      const pageSlug = await uniquePageSlug(engine, slugFromTitle(page.title))
      const doc = await engine.create({
        collection: 'pages',
        data: { title: page.title, slug: pageSlug, blocks: pageTrees[index], _status: 'draft' },
        overrideAccess: true,
      })
      created.push({ id: String(doc.id), title: page.title, slug: pageSlug })
    }

    let coloursApplied = false
    if (applyColours && chosen) {
      const { loadThemeStyles, saveThemeStyles } = await import('@/features/themeStyles/store')
      const { styles } = await loadThemeStyles()
      await saveThemeStyles({ ...styles, colours: themeColoursFor(styles.colours, chosen) })
      coloursApplied = true
    }

    // A website needs its menu and footer: the library's header and footer examples become site templates. They are
    // switched on only when the site has none of that kind yet, so an existing header is never replaced.
    const parts: Array<{ kind: string; id: string; title: string; enabled: boolean }> = []
    for (const kind of ['header', 'footer'] as const) {
      try {
        const part = found.manifestItems.find((candidate) => candidate.type !== 'website' && candidate.kind === 'section' && candidate.category.toLowerCase() === kind)
        if (!part) continue
        const template = await loadItemTemplate(found.row.config, part, {}, found.token)
        if (!template.ok) continue
        const partImported = await importItemPictures(access.context, found.row.config, template.value, `${found.row.url}#${part.file}`, false)
        if (!partImported.ok) continue
        const existing = await engine.find({ collection: 'site-templates', where: { and: [{ kind: { equals: kind } }, { enabled: { equals: true } }] }, limit: 1, depth: 0, overrideAccess: true })
        const enabled = existing.docs.length === 0
        const doc = await engine.create({ collection: 'site-templates', data: { name: part.title, kind, enabled, blocks: partImported.tree }, overrideAccess: true })
        parts.push({ kind, id: String(doc.id), title: part.title, enabled })
      } catch {
        // The pages are already built; a missing header or footer can be added from the Templates hub.
      }
    }

    await recordLibraryAudit(access.context, request, `Built website "${item.title}" (${created.length} draft pages, ${parts.length} header/footer templates${coloursApplied ? `, colours: ${chosen?.id}` : ''})`)
    return libraryJson({ ok: true, pages: created, coloursApplied, templates: parts })
  } catch (error) {
    console.error('template-libraries install-website error:', error instanceof Error ? error.name : 'unknown')
    return libraryJson({ ok: false, error: 'The website could not be built.' }, 500)
  }
}
