/**
 * Tap target check for the site audit (16p). Measures the real size of buttons, links and form fields on a phone sized
 * page through Cloudflare Browser Rendering's REST API (`/scrape` returns each element's box). It is optional: it runs
 * only when `CF_BROWSER_ACCOUNT_ID` and `CF_BROWSER_API_TOKEN` (token with Browser Rendering Edit) are set on the site,
 * so no binding, no extra package and nothing changes for installs that do not use it. Any failure counts as "not measured".
 */

export type BrowserCreds = { accountId: string; token: string }

type FetchLike = (input: string, init?: { signal?: AbortSignal; method?: string; headers?: Record<string, string>; body?: string }) => Promise<Response>

/** WCAG 2.2 level AA minimum target size, in CSS pixels. */
export const MIN_TAP_PX = 24
const SELECTORS = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"]'
const TIMEOUT_MS = 20_000

export function browserCredsFromEnv(env: Record<string, string | undefined> = process.env): BrowserCreds | null {
  const accountId = env.CF_BROWSER_ACCOUNT_ID?.trim()
  const token = env.CF_BROWSER_API_TOKEN?.trim()
  return accountId && token ? { accountId, token } : null
}

type Box = { width?: number; height?: number }

/** Counts the visible elements and those smaller than the minimum in either direction. Pure. */
export function countSmallTargets(boxes: Box[]): { checked: number; small: number } {
  let checked = 0
  let small = 0
  for (const b of boxes) {
    const w = Number(b.width)
    const h = Number(b.height)
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) continue
    checked += 1
    if (w < MIN_TAP_PX || h < MIN_TAP_PX) small += 1
  }
  return { checked, small }
}

/** Number of tap targets and how many are too small on a phone, or null when it could not be measured. */
export async function measureTapTargets(url: string, creds: BrowserCreds, fetchImpl: FetchLike = (u, i) => fetch(u, i)): Promise<{ checked: number; small: number } | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(creds.accountId)}/browser-rendering/scrape`, {
      method: 'POST',
      signal: controller.signal,
      headers: { authorization: `Bearer ${creds.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ url, elements: [{ selector: SELECTORS }], viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } }),
    })
    if (!response.ok) return null
    const json = (await response.json()) as { success?: boolean; result?: { selector: string; results: { width?: number; height?: number }[] }[] }
    if (json.success === false || !Array.isArray(json.result)) return null
    return countSmallTargets(json.result.flatMap((r) => r.results ?? []))
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
