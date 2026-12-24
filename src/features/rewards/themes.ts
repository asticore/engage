/** The admin palettes of the rewards shop: an accent for light and one for dark, held to the admin accent's contrast check. */

import { adminAccentCss } from '@/features/themeStyles/adminAccent'

import { ADMIN_THEMES, type AdminTheme } from './catalogue'

export const THEME_COLOURS: Record<AdminTheme, { value: string; darkValue: string }> = {
  sunset: { value: '#a93c17', darkValue: '#ff9a6b' },
  ocean: { value: '#0a5f7a', darkValue: '#4fd0e8' },
  neon: { value: '#9a1292', darkValue: '#ff8cf2' },
  forest: { value: '#2b6131', darkValue: '#86d98c' },
}

/** '' for an unknown name. One more `:root` than the owner's accent, so the person's choice wins. */
export function rewardThemeCss(name: string): string {
  if (!(ADMIN_THEMES as readonly string[]).includes(name)) return ''
  return adminAccentCss({ id: name, name, system: false, ...THEME_COLOURS[name as AdminTheme] }).replaceAll(':root:root', ':root:root:root')
}
