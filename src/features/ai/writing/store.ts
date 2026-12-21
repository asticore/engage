/**
 * Where the site's own writing rules live: the small key/value table (`eg_engage_meta`), not a column of
 * Integrations, which is at D1's 100-column limit. Server side only.
 */

import { resolveD1Binding } from '@/cms/db/connect'
import { getMeta, setMeta } from '@/features/updates/state'

const KEY = 'ai_writing_rules'
export const WRITING_RULES_MAX = 7000

export async function readWritingRules(): Promise<string> {
  const db = await resolveD1Binding().catch((): null => null)
  if (!db) return ''
  return (await getMeta(db, KEY).catch((): null => null)) ?? ''
}

/** Saves the text (trimmed and capped). An empty text clears the rules. */
export async function saveWritingRules(text: string): Promise<string> {
  const clean = text.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim().slice(0, WRITING_RULES_MAX)
  await setMeta(await resolveD1Binding(), KEY, clean || ' ')
  return clean
}
