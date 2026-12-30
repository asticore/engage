import type { Field } from '@/engine'

type Loose = { type?: string; name?: string; fields?: Loose[]; admin?: Record<string, unknown> }

/**
 * For a section that shows part of a group. The other fields are hidden, never removed: they stay in the form, so a
 * save sends their stored values back (a group is saved whole).
 */
export function narrowFields(fields: Field[], section: { showWithin?: string[]; hideWithin?: string[] }): Field[] {
  const { showWithin, hideWithin } = section
  if (!showWithin && !hideWithin) return fields
  const walk = (list: Loose[]): Loose[] =>
    list.map((field) => {
      if (field.fields) return { ...field, fields: walk(field.fields) }
      const off = field.name !== undefined && (hideWithin?.includes(field.name) || (showWithin !== undefined && !showWithin.includes(field.name)))
      return off ? { ...field, admin: { ...field.admin, hidden: true } } : field
    })
  return (fields as unknown as Loose[]).map((field) => (field.type === 'group' && field.fields ? { ...field, fields: walk(field.fields) } : field)) as unknown as Field[]
}
