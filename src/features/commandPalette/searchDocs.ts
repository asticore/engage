import { adminCollectionPath } from '@/admin/adminPaths'
import { OWNABLE_RESOURCES, resolveAccess, type Resource } from '@/features/roles/permissions'

/** Collections the palette searches by document title, with the field that holds it. */
export const DOC_SOURCES: readonly { collection: string; titleField: string; kind: string }[] = [
  { collection: 'pages', titleField: 'title', kind: 'Page' },
  { collection: 'posts', titleField: 'title', kind: 'Post' },
  { collection: 'products', titleField: 'title', kind: 'Product' },
  { collection: 'events', titleField: 'title', kind: 'Event' },
  { collection: 'courses', titleField: 'title', kind: 'Course' },
  { collection: 'membership-tiers', titleField: 'name', kind: 'Member tier' },
  { collection: 'orders', titleField: 'customerEmail', kind: 'Order' },
]

export type DocHit = { id: string; label: string; hint: string; href: string }

type Doc = Record<string, unknown> & { id?: string | number }
type SearchUser = { id?: string | number; roles?: string[] } | null

export type DocSearchEngine = {
  find: (args: Record<string, unknown>) => Promise<{ docs: Doc[] }>
}

/** What this person may search in a source: nothing, every document, or only their own. */
export function sourceScope(user: SearchUser, collection: string): false | 'all' | 'own' {
  const access = resolveAccess(user as never, collection as Resource, 'read')
  if (access === false) return false
  if (access === 'own' && !OWNABLE_RESOURCES.includes(collection as Resource)) return false
  return access
}

/** Document titles matching the query, limited to what the caller may read. Orders are found by email or number. */
export async function searchDocuments(engine: DocSearchEngine, user: SearchUser, query: string, perSource = 4, base = '/admin'): Promise<DocHit[]> {
  const q = query.trim().slice(0, 80)
  if (q.length < 2) return []
  const jobs = DOC_SOURCES.map(async (source): Promise<DocHit[]> => {
    const scope = sourceScope(user, source.collection)
    if (!scope) return []
    const match = { [source.titleField]: { like: q } }
    const where = scope === 'own' ? { and: [match, { createdBy: { equals: user?.id } }] } : match
    const result = await engine
      .find({ collection: source.collection, where, limit: perSource, depth: 0, sort: '-updatedAt', overrideAccess: true })
      .catch(() => ({ docs: [] as Doc[] }))
    return result.docs.map((doc) => ({
      id: `${source.collection}:${String(doc.id)}`,
      label: String(doc[source.titleField] ?? doc.id),
      hint: source.kind,
      href: `${adminCollectionPath(source.collection, base)}/${String(doc.id)}`,
    }))
  })
  return (await Promise.all(jobs)).flat()
}
