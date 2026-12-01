/**
 * A short plain summary of a public web page for the design assistant: title, description, headings and menu labels.
 * No pictures, scripts or styles are kept, so the prompt stays small and carries nothing the owner did not see.
 */

export type PageDigest = { host: string; title: string; description: string; headings: string[]; menu: string[] }

const text = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#?\w+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const uniq = (list: string[], max: number): string[] => [...new Set(list.filter((v) => v.length > 1 && v.length <= 80))].slice(0, max)

export function digestPage(html: string, host: string): PageDigest {
  const body = html.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ')
  const title = text(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] ?? '').slice(0, 120)
  const description = text(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(body)?.[1] ?? '').slice(0, 200)
  const headings = uniq([...body.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)].map((m) => text(m[1])), 10)
  const nav = [...body.matchAll(/<nav\b[\s\S]*?<\/nav>/gi)].map((m) => m[0]).join(' ')
  const menu = uniq([...nav.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => text(m[1])), 12)
  return { host, title, description, headings, menu }
}
