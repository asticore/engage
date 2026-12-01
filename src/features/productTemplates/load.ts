/** Finds the template for a product page and the blocks of its page. Server only; never throws (no match means the normal page). */
import { getEngine } from '@/lib/engine'
import { resolveDocumentContent } from '@/features/customFields/server'
import { scopeClass, scopeCustomCss } from '@/features/forms/customCss'

import type { ProductFacts } from './conditions'
import { resolveProductTemplate } from './resolve'
import { listProductTemplates } from './store'

export type ProductTemplateView = { id: string; scope: string; css: string; blocks: unknown[] }

export async function loadProductTemplate(product: ProductFacts): Promise<ProductTemplateView | null> {
  try {
    const picked = resolveProductTemplate(await listProductTemplates(), product)
    if (!picked || picked.pageId == null) return null
    const engine = await getEngine()
    const page = (await engine.findByID({ collection: 'pages', id: picked.pageId, depth: 0, overrideAccess: true }).catch((): null => null)) as unknown as { _status?: string; trashedAt?: string | null } | null
    // Only a published page is used, so a draft template never reaches shoppers.
    if (!page || page._status === 'draft' || page.trashedAt) return null
    const content = await resolveDocumentContent('pages', page as never)
    const blocks = (content as { blocks?: unknown[] }).blocks ?? []
    const scope = scopeClass(`pt${picked.id}`)
    return { id: picked.id, scope, css: scopeCustomCss(picked.css, `pt${picked.id}`), blocks }
  } catch {
    return null
  }
}
