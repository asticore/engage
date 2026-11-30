/**
 * Reads the text of a public web page or stylesheet for Clone a site and the design assistant. Server only. Follows no
 * redirects (a redirect could point at a local host) and refuses local and private addresses.
 */
import { assertSafe } from '@/features/dam/importUrl'

export async function readSiteText(url: URL, limit: number): Promise<string> {
  assertSafe(url)
  const res = await fetch(url, { redirect: 'manual', headers: { Accept: 'text/html,text/css' }, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`The site answered ${res.status}.`)
  const type = res.headers.get('content-type') ?? ''
  if (!/text\/(html|css)|application\/xhtml/i.test(type)) throw new Error('That address did not return a web page.')
  const text = await res.text()
  return text.slice(0, limit)
}
