import type { Field } from '@/engine'

/** The Site settings colours that a saved theme replaces (see `legacy` in features/themeStyles/css.ts). */
const REPLACED_COLOURS = new Set(['primaryColor', 'accentColor', 'backgroundColor'])

type Loose = { type?: string; name?: string; fields?: Loose[]; admin?: Record<string, unknown> }

/**
 * Hides the old portal colours in the Site settings `theme` group once a theme is saved under Theming, so there is
 * one place to change colours. The fields stay in the form, so a save sends their stored values back unchanged.
 */
export function hideReplacedLook(slug: string, fields: Field[], themeSaved: boolean): Field[] {
  if (slug !== 'site-settings' || !themeSaved) return fields
  const hide = (list: Loose[]): Loose[] =>
    list.map((field) => {
      if (field.name && REPLACED_COLOURS.has(field.name)) return { ...field, admin: { ...field.admin, hidden: true } }
      return field.type === 'row' && field.fields ? { ...field, fields: hide(field.fields) } : field
    })
  return (fields as unknown as Loose[]).map((field) => (field.type === 'group' && field.name === 'theme' ? { ...field, fields: hide(field.fields ?? []) } : field)) as unknown as Field[]
}
