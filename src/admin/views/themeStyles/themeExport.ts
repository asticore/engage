/**
 * Exports a theme for use outside Engage: CSS variables (theme.css), a Shine variables file and a Bootstrap
 * variables file. Pure. Colour references are resolved to hex, so the files stand alone.
 */
import { buildThemeStylesCss } from '@/features/themeStyles/css'
import type { ThemeStyles } from '@/features/themeStyles/types'

import { resolveColour } from './editorLogic'
import type { InstalledFontOption } from './TypographyControls'

const light = (s: ThemeStyles, id: string) => resolveColour(`@${id}`, s.colours) || '#000000'
const dark = (s: ThemeStyles, id: string) => s.colours.find((c) => c.id === id)?.darkValue || ''

function family(s: ThemeStyles, typeId: string, fonts: readonly InstalledFontOption[], fallback: string): string {
  const t = s.typography.find((x) => x.id === typeId)
  const f = t ? fonts.find((x) => x.id === t.fontFamily) : undefined
  return f ? `"${f.label.replace(/["\;{}<>]/g, '').split(' (')[0]}", ${fallback}` : fallback
}

/** theme.css: the design tokens as CSS variables, light values on :root and dark values under [data-theme="dark"]. */
export function toThemeCss(s: ThemeStyles, fonts: readonly InstalledFontOption[] = []): string {
  const g = s.globals
  const lines = [
    '/* Theme variables exported from Engage. */',
    ':root {',
    ...s.colours.map((c) => `  --eg-c-${c.id}: ${resolveColour(`@${c.id}`, s.colours)};`),
    `  --eg-radius-sm: ${g.scales.radiusSm}px;`,
    `  --eg-radius-md: ${g.scales.radiusMd}px;`,
    `  --eg-radius-lg: ${g.scales.radiusLg}px;`,
    `  --eg-space-base: ${g.scales.spaceBase}px;`,
    `  --eg-font-heading: ${family(s, 'h1', fonts, 'Georgia, serif')};`,
    `  --eg-font-body: ${family(s, 'body', fonts, 'system-ui, sans-serif')};`,
    ...s.typography.filter((t) => t.system).map((t) => `  --eg-size-${t.id}: ${t.size}px;`),
    '}',
  ]
  const darkLines = s.colours.filter((c) => c.darkValue && !c.darkValue.startsWith('@')).map((c) => `  --eg-c-${c.id}: ${c.darkValue};`)
  if (darkLines.length) lines.push('', '[data-theme="dark"] {', ...darkLines, '}')
  return `${lines.join('\n')}\n`
}

/** The full stylesheet the site builds from the theme (buttons, tables, forms, charts and all). */
export function toFullCss(s: ThemeStyles): string {
  return buildThemeStylesCss(s, { saved: true })
}

/** Shine variables: the --sh-* tokens set to the theme colours. */
export function toShineCss(s: ThemeStyles): string {
  const map: Array<[string, string]> = [
    ['--sh-primary', 'primary'],
    ['--sh-secondary', 'secondary'],
    ['--sh-accent', 'accent'],
    ['--sh-success', 'success'],
    ['--sh-warning', 'warning'],
    ['--sh-danger', 'error'],
    ['--sh-bg', 'background'],
    ['--sh-surface', 'surface'],
    ['--sh-text', 'text'],
    ['--sh-text-muted', 'secondary'],
    ['--sh-border', 'border'],
  ]
  const rootLines = map.map(([k, id]) => `  ${k}: ${light(s, id)};`)
  rootLines.push(`  --sh-radius: ${s.globals.scales.radiusMd}px;`)
  const darkLines = map.filter(([, id]) => dark(s, id)).map(([k, id]) => `  ${k}: ${dark(s, id)};`)
  return `:root {\n${rootLines.join('\n')}\n}\n${darkLines.length ? `\n[data-theme="dark"] {\n${darkLines.join('\n')}\n}\n` : ''}`
}

/** Bootstrap (Sass) variables. Put before the Bootstrap import. */
export function toBootstrapScss(s: ThemeStyles, fonts: readonly InstalledFontOption[] = []): string {
  const g = s.globals
  const px = (n: number) => `${n}px`
  const lines = [
    '// Bootstrap variables exported from Engage. Import before bootstrap.',
    `$primary: ${light(s, 'primary')};`,
    `$secondary: ${light(s, 'secondary')};`,
    `$success: ${light(s, 'success')};`,
    `$warning: ${light(s, 'warning')};`,
    `$danger: ${light(s, 'error')};`,
    `$info: ${light(s, 'accent')};`,
    `$body-bg: ${light(s, 'background')};`,
    `$body-color: ${light(s, 'text')};`,
    `$border-color: ${light(s, 'border')};`,
    `$link-color: ${light(s, 'accent')};`,
    `$border-radius-sm: ${px(g.scales.radiusSm)};`,
    `$border-radius: ${px(g.scales.radiusMd)};`,
    `$border-radius-lg: ${px(g.scales.radiusLg)};`,
    `$btn-border-radius: ${px(s.buttons[0]?.radius ?? g.scales.radiusMd)};`,
    `$input-border-radius: ${px(g.forms.fieldRadius)};`,
    `$spacer: ${px(g.scales.spaceBase * 4)};`,
    `$font-family-base: ${family(s, 'body', fonts, 'system-ui, sans-serif')};`,
    `$headings-font-family: ${family(s, 'h1', fonts, 'Georgia, serif')};`,
    `$font-size-base: ${((s.typography.find((t) => t.id === 'body')?.size ?? 16) / 16).toFixed(3)}rem;`,
  ]
  return `${lines.join('\n')}\n`
}
