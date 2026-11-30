import type { ThemeStyles } from './types'

export type ThemeMapDefaults = { markerColour: string; style: string; markerSize: number; markerImage: string; followDark: boolean; googleStyle: string }

/** Site map defaults from Theming, resolved to plain values for the map builder. A colour token becomes its hex. */
export function themeMapDefaults(styles: ThemeStyles): ThemeMapDefaults {
  const m = styles.globals.maps
  const hex = m.markerColour.startsWith('@') ? styles.colours.find((c) => c.id === m.markerColour.slice(1))?.value ?? '' : m.markerColour
  return { markerColour: /^#?[0-9a-fA-F]{6}$/.test(hex) ? hex : '', style: m.style, markerSize: m.markerSize, markerImage: m.markerImage, followDark: m.followDark, googleStyle: m.googleStyle }
}
