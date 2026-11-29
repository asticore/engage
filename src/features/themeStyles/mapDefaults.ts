import type { ThemeStyles } from './types'

/** Site map defaults from Theming, resolved to plain values for the map builder. A colour token becomes its hex. */
export function themeMapDefaults(styles: ThemeStyles): { markerColour: string; style: string } {
  const raw = styles.globals.maps.markerColour
  const hex = raw.startsWith('@') ? styles.colours.find((c) => c.id === raw.slice(1))?.value ?? '' : raw
  return { markerColour: /^#?[0-9a-fA-F]{6}$/.test(hex) ? hex : '', style: styles.globals.maps.style }
}
