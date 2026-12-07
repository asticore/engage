/**
 * Reads the text of a public web page or stylesheet for Clone a site and the design assistant. Server only. Follows no
 * redirects (a redirect could point at a local host) and refuses local and private addresses.
 */
import { assertPublicTarget, assertSafe } from '@/features/dam/importUrl'

export async function readSiteText(url: URL, limit: number): Promise<string> {
  assertSafe(url)
  await assertPublicTarget(url, true)
  const res = await fetch(url, { redirect: 'manual', headers: { Accept: 'text/html,text/css' }, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`The site answered ${res.status}.`)
  const type = res.headers.get('content-type') ?? ''
  if (!/text\/(html|css)|application\/xhtml/i.test(type)) throw new Error('That address did not return a web page.')
  const reader = res.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  while (text.length < limit) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  await reader.cancel().catch((): undefined => undefined)
  return text.slice(0, limit)
}
