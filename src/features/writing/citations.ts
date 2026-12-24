/** Formats a reference from what the person types. Nothing is looked up. */

export const CITE_STYLES = ['APA', 'MLA', 'Chicago'] as const
export type CiteStyle = (typeof CITE_STYLES)[number]
export type Source = { author: string; title: string; site: string; year: string; url: string }

const dot = (s: string): string => (/[.!?]$/.test(s) ? s : `${s}.`)

export function cite(style: CiteStyle, source: Source): string {
  const { author, title, site, year, url } = Object.fromEntries(Object.entries(source).map(([k, v]) => [k, v.trim()])) as Source
  if (!title) return ''
  const parts =
    style === 'APA'
      ? [author && dot(author), `(${year || 'n.d.'}).`, dot(title), site && dot(site), url]
      : style === 'MLA'
        ? [author && dot(author), `"${dot(title)}"`, [site, year, url].filter(Boolean).join(', ')]
        : [author && dot(author), `"${dot(title)}"`, site && dot(site), year && dot(year), url]
  const out = parts.filter(Boolean).join(' ')
  return style === 'APA' && url ? out : dot(out)
}
