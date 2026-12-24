/** A person's saved snippets, in the small key/value table (`eg_engage_meta`). No table of its own. */

import { resolveD1Binding } from '@/cms/db/connect'
import { getMeta, setMeta } from '@/features/updates/state'

export type Snippet = { name: string; text: string }

export const MAX_SNIPPETS = 50
const key = (userId: string): string => `writing_snippets:${userId}`

export function cleanSnippets(value: unknown): Snippet[] {
  let list = value
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  const out = new Map<string, string>()
  for (const item of list as Partial<Snippet>[]) {
    const name = typeof item?.name === 'string' ? item.name.trim().slice(0, 40) : ''
    const text = typeof item?.text === 'string' ? item.text.slice(0, 2000) : ''
    if (name && text.trim()) out.set(name, text)
  }
  return [...out].slice(-MAX_SNIPPETS).map(([name, text]) => ({ name, text }))
}

export async function readSnippets(userId: string): Promise<Snippet[]> {
  const db = await resolveD1Binding().catch((): null => null)
  if (!db) return []
  return cleanSnippets(await getMeta(db, key(userId)).catch((): null => null))
}

/** Saves one snippet (same name replaces it); an empty text removes it. Returns the new list. */
export async function saveSnippet(userId: string, name: string, text: string): Promise<Snippet[]> {
  const db = await resolveD1Binding()
  const rest = cleanSnippets(await getMeta(db, key(userId))).filter((s) => s.name !== name.trim().slice(0, 40))
  const next = cleanSnippets([...rest, { name, text }])
  await setMeta(db, key(userId), JSON.stringify(next))
  return next
}
