/**
 * Cloudflare connection for the setup page. Cloudflare gives third-party apps no sign-in flow, so the person creates one token
 * from a pre-filled Cloudflare page (one click), pastes it, and then picks the website (zone) from a list instead of typing IDs.
 */
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

/** Opens Cloudflare's "create token" page with the permissions Engage needs already chosen (cache purge, zone read). */
export const CLOUDFLARE_TOKEN_LINK =
  'https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=' +
  encodeURIComponent(JSON.stringify([{ key: 'cache_purge', type: 'edit' }, { key: 'zone', type: 'read' }])) +
  '&name=Engage&accountId=*&zoneId=all'

export type CloudflareZone = { id: string; name: string; account: string }

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}`, 'User-Agent': 'engage-setup' })

export async function verifyCloudflareToken(token: string, fetcher: Fetcher = fetch): Promise<boolean> {
  try {
    const res = await fetcher('https://api.cloudflare.com/client/v4/user/tokens/verify', { headers: authHeaders(token) })
    if (!res.ok) return false
    const b = (await res.json()) as { success?: boolean; result?: { status?: string } }
    return b.success === true && b.result?.status === 'active'
  } catch {
    return false
  }
}

/** Websites (zones) the token reaches, with the account each belongs to. */
export async function listCloudflareZones(token: string, fetcher: Fetcher = fetch): Promise<CloudflareZone[]> {
  try {
    const res = await fetcher('https://api.cloudflare.com/client/v4/zones?per_page=50', { headers: authHeaders(token) })
    if (!res.ok) return []
    const b = (await res.json()) as { result?: { id?: string; name?: string; account?: { name?: string } }[] }
    return (b.result ?? [])
      .filter((z) => typeof z.id === 'string' && /^[a-f0-9]{32}$/i.test(z.id) && typeof z.name === 'string')
      .map((z) => ({ id: z.id as string, name: z.name as string, account: z.account?.name ?? '' }))
  } catch {
    return []
  }
}
