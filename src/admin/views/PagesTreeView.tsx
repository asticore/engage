import type { Engine } from '@/engine'
import type { TreePage } from '@/features/pagesTree/plan'
import dynamic from 'next/dynamic'

/** The drag-and-drop tree library loads with this list only, not with every admin screen. */
const PagesTreeClient = dynamic(() => import('./PagesTreeClient').then((mod) => mod.PagesTreeClient))

interface PagesTreeViewProps {
  engine?: Engine
  /** The signed-in person: without it the list only returns published pages, so drafts would be missing. */
  user?: unknown
  hasCreatePermission?: boolean
  newDocumentURL?: string
  searchParams?: Record<string, string | string[] | undefined>
}

/**
 * Server component that fetches pages and renders the tree view.
 * Mirrors the MediaGalleryView signature.
 */
/** A relationship value is a bare id at depth 0, or an object (`id` or `value`) when populated. */
export function parentId(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (typeof raw === 'object') {
    const o = raw as { id?: unknown; value?: unknown }
    return parentId(o.id ?? o.value ?? null)
  }
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** The page fields the tree reads from the list query. */
type PageDoc = {
  id: number | string
  title?: string
  slug?: string
  parent?: unknown
  sortOrder?: number
  isHomepage?: boolean
  trashedAt?: string | null
  _status?: string
}

export async function PagesTreeView(props: PagesTreeViewProps) {
  const { engine, hasCreatePermission = false, newDocumentURL = '', user } = props

  let pages: TreePage[] = []

  if (engine) {
    try {
      const result = await engine.find({
        collection: 'pages',
        limit: 0,
        depth: 0,
        // Every field the tree uses is a plain column: skip the block table reads for all pages.
        lite: true,
        overrideAccess: false,
        user: user as never,
      })

      if (result.docs && Array.isArray(result.docs)) {
        // Trashed pages are hidden from the tree (they live in the trash).
        pages = (result.docs as PageDoc[]).filter((doc) => !doc.trashedAt).map((doc) => ({
          id: Number(doc.id),
          title: String(doc.title || ''),
          slug: String(doc.slug || ''),
          parent: parentId(doc.parent),
          sortOrder: Number(doc.sortOrder ?? 0),
          isHomepage: doc.isHomepage === true,
          status: doc._status === 'published' ? ('published' as const) : ('draft' as const),
        }))
      }
    } catch (err) {
      console.error('Failed to fetch pages for tree view:', err)
    }
  }

  return <PagesTreeClient pages={pages} canEdit={hasCreatePermission} newDocumentURL={newDocumentURL} />
}

export default PagesTreeView
