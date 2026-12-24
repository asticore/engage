/** The site and personal dictionaries, kept in the small key/value table (`eg_engage_meta`). No table of its own. */

import { resolveD1Binding } from '@/cms/db/connect'
import { getMeta, setMeta } from '@/features/updates/state'

const SITE = 'writing_words'
const mine = (userId: string): string => `writing_words:${userId}`
export const MAX_WORDS = 500
const WORD = /^[\p{L}\p{N}][\p{L}\p{N}'’.-]{0,39}$/u

export function parseWords(raw: string | null | undefined): string[] {
  return [...new Set((raw ?? '').split('\n').map((w) => w.trim()).filter((w) => WORD.test(w)))].slice(-MAX_WORDS)
}

export async function readWords(userId: string): Promise<{ site: string[]; mine: string[] }> {
  const db = await resolveD1Binding().catch((): null => null)
  if (!db) return { site: [], mine: [] }
  const [site, own] = await Promise.all([SITE, mine(userId)].map((key) => getMeta(db, key).catch((): null => null)))
  return { site: parseWords(site), mine: parseWords(own) }
}

/** Adds one word. False when it is not a word. */
export async function addWord(word: string, scope: 'site' | 'mine', userId: string): Promise<boolean> {
  if (!WORD.test(word)) return false
  const db = await resolveD1Binding()
  const key = scope === 'site' ? SITE : mine(userId)
  await setMeta(db, key, parseWords(`${(await getMeta(db, key)) ?? ''}\n${word}`).join('\n'))
  return true
}
