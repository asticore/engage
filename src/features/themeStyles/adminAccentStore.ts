/**
 * Server side of the admin accent pick. The pick is the theme colour id in `eg_engage_meta` key `admin_accent`;
 * '' (or no row) means the built-in navy and cyan. Server only.
 */
import { resolveD1Binding } from '@/cms/db/connect'
import { getSiteSnapshot } from '@/features/speed/siteSnapshot'
import { getMeta, setMeta } from '@/features/updates/state'

import { adminAccentCheck, adminAccentCss, adminAccentOptions } from './adminAccent'
import { loadThemeStyles, type ThemeStylesD1 } from './store'
import type { ThemeColour } from './types'

const KEY = 'admin_accent'

type Db = Awaited<ReturnType<typeof resolveD1Binding>>

/**
 * The theme colours as the site shows them. Without a saved theme, primary and accent take the site settings
 * (theme.primaryColor, theme.accentColor), the same as the public site (features/themeStyles/css.ts).
 */
async function themeColours(db: Db): Promise<ThemeColour[]> {
  const { styles, saved } = await loadThemeStyles(db as unknown as ThemeStylesD1)
  if (saved) return styles.colours
  const theme = (await getSiteSnapshot().catch((): null => null))?.settings?.theme as { primaryColor?: string; accentColor?: string } | undefined
  return styles.colours.map((c) => {
    if (c.id === 'primary' && theme?.primaryColor) return { ...c, value: theme.primaryColor }
    if (c.id === 'accent' && theme?.accentColor) return { ...c, value: theme.accentColor }
    return c
  })
}

async function readPick(db: Db): Promise<string> {
  return (await getMeta(db, KEY).catch((): null => null)) ?? ''
}

/** The layout's CSS. Reads one meta row; the theme is read only when a pick is saved. Never throws. */
export async function readAdminAccentCss(): Promise<string> {
  try {
    const db = await resolveD1Binding()
    const pick = await readPick(db)
    if (!pick) return ''
    const colour = (await themeColours(db)).find((c) => c.id === pick) ?? null
    return adminAccentCss(colour)
  } catch {
    return ''
  }
}

export type AdminAccentView = {
  /** Saved pick, '' for the default. A pick that no longer exists reads as ''. */
  pick: string
  options: { id: string; name: string }[]
  check: { light: boolean; dark: boolean }
}

export async function readAdminAccentView(): Promise<AdminAccentView> {
  const db = await resolveD1Binding()
  const options = adminAccentOptions(await themeColours(db))
  const saved = await readPick(db)
  const colour = options.find((c) => c.id === saved) ?? null
  return {
    pick: colour?.id ?? '',
    options: options.map((c) => ({ id: c.id, name: c.name })),
    check: colour ? adminAccentCheck(colour) : { light: false, dark: false },
  }
}

/** Saves the pick. Returns null when the id is neither '' nor one of the offered colours. */
export async function saveAdminAccentPick(id: string): Promise<AdminAccentView | null> {
  const db = await resolveD1Binding()
  const options = adminAccentOptions(await themeColours(db))
  if (id !== '' && !options.some((c) => c.id === id)) return null
  await setMeta(db, KEY, id)
  return readAdminAccentView()
}
