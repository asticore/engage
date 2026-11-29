import { cache } from 'react'

import { applyTranslationsContext } from './applyTranslations'
import { buildLabelDictionary, translateLabel, type LabelDictionary, type LabelKind } from './labelText'

/** The label dictionary for this request's language. Empty on a single-language site, so names show as stored. */
export const currentLabelDictionary = cache(async (): Promise<LabelDictionary> => {
  try {
    const ctx = await applyTranslationsContext()
    return ctx ? buildLabelDictionary(ctx.rows, ctx.locale, ctx.settings) : {}
  } catch {
    // A name that cannot be looked up shows as stored.
    return {}
  }
})

/** One name in the visitor's language, for server components. */
export async function labelFor(kind: LabelKind, name: string): Promise<string> {
  return translateLabel(await currentLabelDictionary(), kind, name)
}
