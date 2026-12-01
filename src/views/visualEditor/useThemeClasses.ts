import { useEffect, useState } from 'react'

import { makeThemeClass, splitStyleForClass } from '@/features/themeStyles/classFromBlock'
import type { ThemeClass } from '@/features/themeStyles/types'
import type { BlockStyle } from '@/lib/blockStyle'

export type ThemeClassOption = { id: string; name: string; kind: ThemeClass['kind'] }

const ID = /^[a-z0-9-]{1,32}$/
const KINDS = ['button', 'card', 'other']

/** Keeps only entries with a slug id. Anything else gives []. */
export function parseThemeClasses(json: unknown): ThemeClassOption[] {
  const list = (json as { classes?: unknown } | null)?.classes
  if (!Array.isArray(list)) return []
  const out: ThemeClassOption[] = []
  for (const item of list) {
    const { id, name, kind } = (item ?? {}) as { id?: unknown; name?: unknown; kind?: unknown }
    if (typeof id !== 'string' || !ID.test(id)) continue
    out.push({ id, name: typeof name === 'string' && name.trim() ? name : id, kind: KINDS.includes(kind as string) ? (kind as ThemeClass['kind']) : 'other' })
  }
  return out
}

let cache: Promise<ThemeClassOption[]> | null = null

/** One fetch per page load (names only, same public route the other style pickers use). */
export function loadThemeClasses(fetchImpl: typeof fetch = fetch): Promise<ThemeClassOption[]> {
  if (!cache) {
    cache = fetchImpl('/api/theme-styles-public', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then(parseThemeClasses)
      .catch((): ThemeClassOption[] => [])
  }
  return cache
}

/** Test hook and post-create refresh: forget the cached result. */
export function resetThemeClassesCache(): void {
  cache = null
}

/** Theme style classes for the Design panel; [] until loaded or on any failure. */
export function useThemeClasses(): [ThemeClassOption[], () => void] {
  const [classes, setClasses] = useState<ThemeClassOption[]>([])
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    void loadThemeClasses().then((c) => {
      if (live) setClasses(c)
    })
    return () => {
      live = false
    }
  }, [tick])
  return [classes, () => { resetThemeClassesCache(); setTick((n) => n + 1) }]
}

/**
 * Saves a new class made from `style` into the theme and returns the block's new style: the copied settings are
 * removed and `styleClass` points at the new class. Returns null when the save fails.
 */
export async function createClassFromBlock(name: string, kind: ThemeClass['kind'], style: BlockStyle, fetchImpl: typeof fetch = fetch): Promise<BlockStyle | null> {
  try {
    const current = await fetchImpl('/api/admin-theme-styles', { credentials: 'include' })
    const body = (await current.json().catch((): null => null)) as { ok?: boolean; styles?: { classes?: ThemeClass[] } } | null
    if (!current.ok || !body?.ok || !body.styles) return null
    const existing = Array.isArray(body.styles.classes) ? body.styles.classes : []
    const { declarations, remaining } = splitStyleForClass(style)
    if (Object.keys(declarations).length === 0) return null
    const created = makeThemeClass(name, kind, declarations, existing.map((c) => c.id))
    const saved = await fetchImpl('/api/admin-theme-styles', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ styles: { ...body.styles, classes: [...existing, created] } }),
    })
    const result = (await saved.json().catch((): null => null)) as { ok?: boolean } | null
    if (!saved.ok || !result?.ok) return null
    resetThemeClassesCache()
    return { ...remaining, styleClass: created.id }
  } catch {
    return null
  }
}
