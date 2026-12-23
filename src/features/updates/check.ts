import { parseManifest, type ReleaseManifest } from './manifest'
import { latestFrom, updateAvailable, updateLinks, UPSTREAM_REPO, type UpdateLinks } from './versions'

export type UpdateCheck = { current: string; latest: string | null; updateAvailable: boolean; links: UpdateLinks; checkedAt: string; error?: string; manifest?: ReleaseManifest }

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'engage-update-check' }

/**
 * Asks GitHub for the newest release of the upstream repository. The release's own manifest.json is read first: it is a plain
 * download with no rate limit, while the GitHub API allows only 60 anonymous calls an hour per address, which Workers share.
 * package.json on main is used only when there are no releases at all (main can be ahead of what was released). Sends nothing about this site. Never throws: a failed check says so and reports no update.
 */
export async function checkForUpdate(current: string, fork: string | undefined, fetcher: Fetcher = fetch, now = new Date(), source: string = UPSTREAM_REPO): Promise<UpdateCheck> {
  const base = { current, checkedAt: now.toISOString() }
  try {
    let latest = null as ReturnType<typeof latestFrom>
    let manifest = await readManifest(`https://github.com/${source}/releases/latest/download/manifest.json`, fetcher)
    if (manifest) latest = latestFrom({ tag_name: `v${manifest.version}` })
    let noReleases = false
    if (!latest) {
      const release = await fetcher(`https://api.github.com/repos/${source}/releases/latest`, { headers: HEADERS })
      if (release.ok) latest = latestFrom(await release.json().catch((): null => null))
      noReleases = release.status === 404
    }
    if (!latest && noReleases) {
      const pkg = await fetcher(`https://raw.githubusercontent.com/${source}/main/package.json`, { headers: { 'User-Agent': HEADERS['User-Agent'] } })
      if (pkg.ok) latest = latestFrom(await pkg.json().catch((): null => null))
    }
    if (!latest) return { ...base, latest: null, updateAvailable: false, links: updateLinks(fork, null, source), error: 'Could not read the latest version.' }
    const available = updateAvailable(current, latest.version)
    // The release's manifest.json says whether the update touches the database. Optional: older releases have none.
    if (!available) manifest = undefined
    else manifest ??= await readManifest(`https://github.com/${source}/releases/download/${encodeURIComponent(latest.tag)}/manifest.json`, fetcher)
    return { ...base, latest: latest.version, updateAvailable: available, links: updateLinks(fork, latest.tag, source), ...(manifest ? { manifest } : {}) }
  } catch {
    return { ...base, latest: null, updateAvailable: false, links: updateLinks(fork, null, source), error: 'Could not reach GitHub.' }
  }
}

export async function readManifest(url: string, fetcher: Fetcher): Promise<ReleaseManifest | undefined> {
  try {
    const res = await fetcher(url, { headers: { 'User-Agent': HEADERS['User-Agent'] }, redirect: 'follow' })
    return res.ok ? parseManifest(await res.json()) : undefined
  } catch {
    return undefined
  }
}
