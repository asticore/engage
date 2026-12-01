/**
 * Domain status check for the Domains screen: is DNS answering for the host, and does HTTPS work with a valid
 * certificate. Server only; the fetcher is injectable for tests. Nothing here writes to Cloudflare.
 *
 * DNS is read through Cloudflare's public DNS-over-HTTPS resolver (A, AAAA and CNAME). HTTPS is a HEAD request to the
 * host: a certificate that is not issued yet makes the request fail, which is reported as "certificate pending".
 */

export type DnsState = 'ok' | 'missing' | 'unknown'
export type HttpsState = 'ok' | 'pending' | 'error' | 'skipped'
export type DomainStatus = { host: string; dns: DnsState; https: HttpsState; httpStatus: number | null; advice: StatusAdvice }
/** Which plain-language next step the screen shows. Keys map to `domainStatus.*` admin strings. */
export type StatusAdvice = 'ready' | 'addDns' | 'waitCertificate' | 'checkWorker' | 'unknown'

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

type DohAnswer = { Status?: number; Answer?: Array<{ type?: number }> }

/** DNS record types that mean the name resolves: A, AAAA, CNAME. */
const RESOLVING = new Set([1, 5, 28])

async function resolves(host: string, fetcher: Fetcher): Promise<DnsState> {
  let answered = false
  for (const type of ['A', 'AAAA']) {
    try {
      const response = await fetcher(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) continue
      answered = true
      const body = (await response.json().catch((): null => null)) as DohAnswer | null
      if (body?.Answer?.some((record) => record.type !== undefined && RESOLVING.has(record.type))) return 'ok'
    } catch {
      // Try the next record type.
    }
  }
  return answered ? 'missing' : 'unknown'
}

/** The next step, from the two checks. Pure. */
export function adviceFor(dns: DnsState, https: HttpsState, httpStatus: number | null): StatusAdvice {
  if (dns === 'missing') return 'addDns'
  if (dns === 'unknown') return 'unknown'
  if (https === 'ok') return httpStatus !== null && httpStatus >= 500 ? 'checkWorker' : 'ready'
  if (https === 'pending') return 'waitCertificate'
  return 'checkWorker'
}

export async function checkDomainStatus(host: string, fetcher: Fetcher = fetch): Promise<DomainStatus> {
  const dns = await resolves(host, fetcher)
  if (dns !== 'ok') return { host, dns, https: 'skipped', httpStatus: null, advice: adviceFor(dns, 'skipped', null) }
  try {
    const response = await fetcher(`https://${host}/`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(8000) })
    return { host, dns, https: 'ok', httpStatus: response.status, advice: adviceFor(dns, 'ok', response.status) }
  } catch {
    // DNS answers but the secure connection fails: the certificate is usually still being issued.
    return { host, dns, https: 'pending', httpStatus: null, advice: adviceFor(dns, 'pending', null) }
  }
}
