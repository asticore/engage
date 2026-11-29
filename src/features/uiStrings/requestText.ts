import { requestLocale } from '@/features/email/recipientLocale'

import type { UiStringKey } from './keys'
import { loadStrings, t, type UiStringVars } from './t'

export type RequestText = (key: UiStringKey, vars?: UiStringVars) => string

/**
 * Text for a message a server route sends back to the visitor making the request (an error, a refusal, a note), in their
 * portal language. English when languages are off or there is no request. Never throws.
 */
export async function requestText(locale?: string | null): Promise<RequestText> {
  let lang = locale ?? null
  try {
    if (!lang) lang = await requestLocale()
    if (lang) await loadStrings(lang)
  } catch {
    lang = null
  }
  return (key, vars) => t(key, lang, vars)
}
