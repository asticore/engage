/**
 * GitHub sign-in for the setup page (device flow): the person opens github.com, types a short code, approves, then picks the
 * install repository from a list. No token is ever pasted. Needs the Worker setting `GITHUB_CLIENT_ID` (a GitHub App or OAuth
 * app with device flow on); without it the setup page falls back to the token box.
 */
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

export type DeviceStart = { deviceCode: string; userCode: string; verificationUri: string; interval: number; expiresIn: number }
export type DevicePoll = { status: 'pending' | 'slow_down' | 'denied' | 'expired' | 'error'; token?: undefined } | { status: 'ok'; token: string }

const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'engage-setup' }

export const cleanClientId = (raw: unknown): string => {
  const id = typeof raw === 'string' ? raw.trim() : ''
  return /^[A-Za-z0-9._-]{8,80}$/.test(id) ? id : ''
}

export async function startDeviceFlow(clientId: string, fetcher: Fetcher = fetch): Promise<DeviceStart | null> {
  try {
    const res = await fetcher('https://github.com/login/device/code', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ client_id: clientId, scope: 'repo' }) })
    if (!res.ok) return null
    const b = (await res.json()) as { device_code?: string; user_code?: string; verification_uri?: string; interval?: number; expires_in?: number }
    if (!b.device_code || !b.user_code || b.verification_uri !== 'https://github.com/login/device') return null
    return { deviceCode: b.device_code, userCode: b.user_code, verificationUri: b.verification_uri, interval: Math.max(5, Number(b.interval) || 5), expiresIn: Number(b.expires_in) || 900 }
  } catch {
    return null
  }
}

export async function pollDeviceFlow(clientId: string, deviceCode: string, fetcher: Fetcher = fetch): Promise<DevicePoll> {
  try {
    const res = await fetcher('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ client_id: clientId, device_code: deviceCode, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }),
    })
    const b = (await res.json()) as { access_token?: string; error?: string }
    if (b.access_token) return { status: 'ok', token: b.access_token }
    if (b.error === 'authorization_pending') return { status: 'pending' }
    if (b.error === 'slow_down') return { status: 'slow_down' }
    if (b.error === 'access_denied') return { status: 'denied' }
    if (b.error === 'expired_token') return { status: 'expired' }
    return { status: 'error' }
  } catch {
    return { status: 'error' }
  }
}

/** Repositories the signed-in person can write to (owner, collaborator or organisation), newest first, for the picker. */
export async function listWritableRepos(token: string, fetcher: Fetcher = fetch): Promise<string[]> {
  try {
    const res = await fetcher('https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member', {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'User-Agent': 'engage-setup', 'X-GitHub-Api-Version': '2022-11-28' },
    })
    if (!res.ok) return []
    const rows = (await res.json()) as { full_name?: string; permissions?: { push?: boolean } }[]
    return rows.filter((r) => r.permissions?.push && typeof r.full_name === 'string').map((r) => r.full_name as string)
  } catch {
    return []
  }
}
