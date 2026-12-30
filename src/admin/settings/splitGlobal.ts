/**
 * Settings pages show each part of a global as its own dropdown, never a dropdown inside a dropdown.
 * A global section with more than one part (its ungrouped "General" fields and each top-level group)
 * is split here into one section per part. Each part saves only its own fields (see EditForm's onlyKeys).
 * Pure: shared by the settings page (server), its search index and the settings hub.
 */

type FieldLike = { type?: string; name?: string; label?: unknown; fields?: FieldLike[]; tabs?: Array<{ name?: string }>; admin?: { hidden?: boolean; description?: unknown; condition?: unknown } }

export type GlobalPart = {
  /** The part's anchor in `#tab/section` links. The first part keeps the section's own anchor, so old links still land. */
  key: string
  title: string
  description?: string
  onlyGroups?: string[]
  excludeGroups?: string[]
  /** True for the first part: it carries the global's status chip. */
  first: boolean
}

const humanize = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase())
const labelOf = (field: FieldLike): string => (typeof field.label === 'string' && field.label ? field.label : humanize(field.name ?? ''))
const descriptionOf = (field: FieldLike): string | undefined => (typeof field.admin?.description === 'string' ? field.admin.description : undefined)
const isGroup = (field: FieldLike): field is FieldLike & { name: string } => field.type === 'group' && typeof field.name === 'string' && field.name.length > 0

/** The anchor of one group's part. */
export const partKey = (anchor: string, group: string): string => `${anchor}-${group}`

/**
 * The parts a global section splits into, or null when it is already one part (a single group,
 * a hand-picked list of fields, or a global laid out in named tabs).
 */
export function splitGlobalParts(
  fields: readonly FieldLike[],
  section: { slug: string; key?: string; onlyGroups?: string[]; excludeGroups?: string[]; onlyFields?: string[]; switchList?: boolean },
  /** The saved document, when known: a group whose `admin.condition` hides it for this data gets no part of its own. */
  doc?: Record<string, unknown> | null,
): GlobalPart[] | null {
  if (section.switchList || section.onlyFields || (section.onlyGroups && section.onlyGroups.length < 2)) return null
  if (fields.some((f) => f.type === 'tabs' && (f.tabs ?? []).some((t) => t.name))) return null
  const anchor = section.key ?? section.slug
  const allGroups = fields.filter(isGroup).map((f) => f.name)
  const shownFor = (field: FieldLike): boolean => {
    const condition = field.admin?.condition
    if (!doc || typeof condition !== 'function') return true
    try {
      return Boolean((condition as (data: unknown, siblingData: unknown) => unknown)(doc, doc))
    } catch {
      return true
    }
  }
  const groups = fields.filter(isGroup).filter((f) => !f.admin?.hidden && shownFor(f) && !section.excludeGroups?.includes(f.name) && (!section.onlyGroups || section.onlyGroups.includes(f.name)))
  const hasGeneral = !section.onlyGroups && fields.some((f) => !isGroup(f) && f.type !== 'ui' && !f.admin?.hidden)
  if (groups.length + (hasGeneral ? 1 : 0) < 2) return null
  const parts: GlobalPart[] = []
  if (hasGeneral) parts.push({ key: anchor, title: 'General', excludeGroups: allGroups, first: true })
  groups.forEach((group, index) => {
    const first = !hasGeneral && index === 0
    parts.push({ key: first ? anchor : partKey(anchor, group.name), title: labelOf(group), description: descriptionOf(group), onlyGroups: [group.name], first })
  })
  return parts
}
