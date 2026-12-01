/**
 * Where a shared style class is used. Blocks store the class id under `styleClass` (flat design) or inside the
 * grouped design object, so the walk looks for that key anywhere in a stored document. Bounded like the media
 * usage scan: at most SCAN_LIMIT documents per collection are read.
 */
export const CLASS_SCAN_LIMIT = 200
const MAX_DEPTH = 40

export const CLASS_USAGE_COLLECTIONS = ['pages', 'posts', 'products', 'lessons', 'events', 'courses', 'reusable-sections'] as const

/** Number of blocks (objects with `styleClass` equal to an id) per id found in one stored document. */
export function countStyleClasses(value: unknown, into: Record<string, number> = {}): Record<string, number> {
  const walk = (node: unknown, depth: number): void => {
    if (depth > MAX_DEPTH || node === null || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1)
      return
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'styleClass' && typeof child === 'string') into[child] = (into[child] ?? 0) + 1
      else walk(child, depth + 1)
    }
  }
  walk(value, 0)
  return into
}

/** A copy of the document without `styleClass: id`, and how many blocks changed. The input is never mutated. */
export function stripStyleClass(value: unknown, id: string): { value: unknown; removed: number } {
  let removed = 0
  const walk = (node: unknown, depth: number): unknown => {
    if (depth > MAX_DEPTH || node === null || typeof node !== 'object') return node
    if (Array.isArray(node)) return node.map((item) => walk(item, depth + 1))
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'styleClass' && child === id) {
        removed += 1
        continue
      }
      out[key] = walk(child, depth + 1)
    }
    return out
  }
  const next = walk(value, 0)
  return { value: next, removed }
}

export type ClassUsageEngine = {
  find: (args: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>>; totalDocs?: number }>
  update: (args: Record<string, unknown>) => Promise<unknown>
}

export type ClassUsageReport = { counts: Record<string, number>; unchecked: string[]; truncated: string[] }

/** Blocks per class id across the content collections. A collection that cannot be read is listed under `unchecked`. */
export async function scanClassUsage(engine: ClassUsageEngine, collections: readonly string[] = CLASS_USAGE_COLLECTIONS): Promise<ClassUsageReport> {
  const counts: Record<string, number> = {}
  const unchecked: string[] = []
  const truncated: string[] = []
  for (const collection of collections) {
    try {
      const scan = await engine.find({ collection, limit: CLASS_SCAN_LIMIT, page: 1, depth: 0, overrideAccess: true })
      if ((scan.totalDocs ?? scan.docs.length) > CLASS_SCAN_LIMIT) truncated.push(collection)
      for (const doc of scan.docs) countStyleClasses(doc, counts)
    } catch {
      unchecked.push(collection)
    }
  }
  return { counts, unchecked, truncated }
}

/** Removes the class from every block that uses it. Returns blocks changed. Documents are only written when they change. */
export async function removeClassFromContent(engine: ClassUsageEngine, id: string, collections: readonly string[] = CLASS_USAGE_COLLECTIONS): Promise<{ removed: number; unchecked: string[] }> {
  let removed = 0
  const unchecked: string[] = []
  for (const collection of collections) {
    try {
      const scan = await engine.find({ collection, limit: CLASS_SCAN_LIMIT, page: 1, depth: 0, overrideAccess: true })
      for (const doc of scan.docs) {
        if (!countStyleClasses(doc)[id]) continue
        // Write back only the top-level fields that held the class, so system fields are never touched.
        const data: Record<string, unknown> = {}
        let n = 0
        for (const [key, field] of Object.entries(doc)) {
          if (!countStyleClasses(field)[id]) continue
          const stripped = stripStyleClass(field, id)
          data[key] = stripped.value
          n += stripped.removed
        }
        if (n === 0 || doc.id === undefined) continue
        await engine.update({ collection, id: doc.id, data, overrideAccess: true })
        removed += n
      }
    } catch {
      unchecked.push(collection)
    }
  }
  return { removed, unchecked }
}
