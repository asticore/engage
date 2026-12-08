/**
 * Reads a JSON document for an import by site URL. Redirects are followed by hand, at most MAX_REDIRECTS
 * of them. Every hop is checked with assertSafe (https, no credentials, default port, no local or private
 * literal) and checkDeliveryTarget (DNS over HTTPS, blocked ranges) before it is contacted, and the body is
 * read through a byte cap, so a large or redirected response is refused before it is parsed.
 */
import { assertSafe, ImportError } from '@/features/dam/importUrl'
import { checkDeliveryTarget } from '@/features/webhooks/outbound'

export const MAX_REDIRECTS = 5

const isRedirect = (status: number): boolean => status >= 300 && status < 400

export type FetchJsonOptions = {
  maxBytes: number
  timeoutMs: number
  /** Test seam: the network call. Defaults to the global fetch. */
  fetchImpl?: typeof fetch
  /** Test seam: the DNS lookup used by checkDeliveryTarget. Defaults to DNS over HTTPS. */
  resolveHost?: (host: string) => Promise<string[]>
}

async function assertPublicHop(url: URL, resolveHost: FetchJsonOptions['resolveHost']): Promise<void> {
  assertSafe(url)
  const check = await checkDeliveryTarget(url.href, resolveHost)
  if (check.ok) return
  const permanent = 'permanent' in check && check.permanent
  throw new ImportError(permanent ? 'That address is not allowed.' : 'The address could not be checked. Try again shortly.', permanent ? 400 : 502)
}

async function readJsonCapped(response: Response, maxBytes: number): Promise<unknown> {
  const tooLarge = new ImportError('The site sent more data than the import can read (6 MB).', 413)
  if (!response.ok) throw new ImportError(`HTTP ${response.status}`, 502)
  if (Number(response.headers.get('content-length') ?? '0') > maxBytes) {
    await response.body?.cancel().catch((): void => undefined)
    throw tooLarge
  }
  if (!response.body) throw new ImportError('The site sent no data.', 502)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch((): void => undefined)
      throw tooLarge
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown
  } catch {
    throw new ImportError('The site did not send valid JSON.', 502)
  }
}

export async function fetchJsonChecked(start: URL, options: FetchJsonOptions): Promise<unknown> {
  const fetchImpl = options.fetchImpl ?? fetch
  const signal = AbortSignal.timeout(options.timeoutMs)
  let url = start
  for (let redirects = 0; ; redirects += 1) {
    await assertPublicHop(url, options.resolveHost)
    let response: Response
    try {
      response = await fetchImpl(url.href, { headers: { Accept: 'application/json' }, redirect: 'manual', signal })
    } catch {
      throw new ImportError('The site could not be read. Try again shortly.', 502)
    }
    if (!isRedirect(response.status)) return readJsonCapped(response, options.maxBytes)
    await response.body?.cancel().catch((): void => undefined)
    if (redirects >= MAX_REDIRECTS) throw new ImportError('The address redirected too many times.', 502)
    const location = response.headers.get('location')
    if (!location) throw new ImportError('The site redirected without an address.', 502)
    url = new URL(location, url)
  }
}
