/**
 * The look of the site's theme colours, for the Examples tab: which of light and dark the site has, and the
 * colours each one is made of. Pictures of examples follow it, so a site with a black background is shown
 * dark examples and a site with both a light and a dark look can switch between the two. Pure functions.
 */

export type LookShade = 'light' | 'dark'

export type SiteLook = {
  /** The shades the theme has, the default one first. One or two entries. */
  shades: LookShade[]
  /** Background, primary and accent for each shade, as written in the theme (for the small colour dots). */
  swatches: Record<LookShade, string[]>
}

type ColourLike = { id: string; value: string; darkValue?: string }

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/** 0 (black) to 1 (white), or null when the value is not a plain hex colour. */
export function luminanceOf(value: string): number | null {
  const m = HEX.exec(value.trim())
  if (!m) return null
  const hex = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
}

const shadeOf = (value: string): LookShade | null => {
  const lum = luminanceOf(value)
  return lum === null ? null : lum < 0.4 ? 'dark' : 'light'
}

export function siteLook(colours: readonly ColourLike[]): SiteLook {
  const find = (id: string) => colours.find((c) => c.id === id)
  const bg = find('background')
  const primary = find('primary')
  const accent = find('accent')
  const lightBg = bg?.value || '#ffffff'
  const darkBg = bg?.darkValue || ''
  const first = shadeOf(lightBg) ?? 'light'
  const shades: LookShade[] = [first]
  const second = darkBg ? shadeOf(darkBg) : null
  if (second && second !== first) shades.push(second)
  const pick = (shade: LookShade, base: ColourLike | undefined, fallback: string) => {
    const useDark = shade !== first && Boolean(base?.darkValue)
    return (useDark ? base?.darkValue : base?.value) || fallback
  }
  const row = (shade: LookShade) => [shade === first ? lightBg : darkBg || lightBg, pick(shade, primary, '#4f46e5'), pick(shade, accent, '#f59e0b')]
  return { shades, swatches: { light: row('light'), dark: row('dark') } }
}
