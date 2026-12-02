/**
 * Media copy for the WordPress import: finds the images a body uses, copies
 * each one into the media library once, and rewrites the addresses so the
 * imported content points at the library copy. Pure helpers plus one small
 * driver that takes the copy function as an argument (the route supplies the
 * safe downloader), so it can be tested without a network.
 */

const IMG_SRC = /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi

/** Unique http(s) image addresses in a body, in order. */
export function extractImageUrls(html: string): string[] {
  const found = new Set<string>()
  for (const match of html.matchAll(IMG_SRC)) {
    const url = (match[1] ?? match[2] ?? '').trim()
    if (/^https?:\/\//i.test(url)) found.add(url)
  }
  return [...found]
}

/** Replaces each mapped address in img src attributes. Unmapped images are left alone. */
export function rewriteImageUrls(html: string, map: Map<string, string>): string {
  if (map.size === 0) return html
  return html.replace(IMG_SRC, (whole, dq: string | undefined, sq: string | undefined) => {
    const url = (dq ?? sq ?? '').trim()
    const local = map.get(url)
    return local ? whole.replace(url, local) : whole
  })
}

export type CopyMedia = (url: string) => Promise<string | null>
export type MediaCopyReport = { copied: number; failed: number; failures: string[] }

/** Copies every distinct image used by the items (and featured images). Returns old to new addresses. */
export async function copyImages(urls: string[], copy: CopyMedia, limit = 200): Promise<{ map: Map<string, string>; report: MediaCopyReport }> {
  const map = new Map<string, string>()
  const report: MediaCopyReport = { copied: 0, failed: 0, failures: [] }
  for (const url of [...new Set(urls)].slice(0, limit)) {
    try {
      const local = await copy(url)
      if (local) {
        map.set(url, local)
        report.copied++
      } else {
        report.failed++
        report.failures.push(url)
      }
    } catch {
      report.failed++
      report.failures.push(url)
    }
  }
  const skippedOverLimit = new Set(urls).size - Math.min(new Set(urls).size, limit)
  report.failed += skippedOverLimit
  return { map, report }
}
