#!/usr/bin/env node
// Build step for a lean Engage install (runs on Cloudflare Workers Builds, or locally with `npm run build`).
// Downloads the release named in engage.config.json from the source repository, checks its checksums and unpacks it to
// .engage/, which wrangler.jsonc deploys. Nothing from the source repository is kept in this repo.
//
//   engage.config.json  { "source": "owner/repo", "version": "latest" | "1.2.3" }
//   ENGAGE_SOURCE        overrides "source" (owner/repo or github.com URL)
//   ENGAGE_SOURCE_TOKEN  needed only if the source repository is private
import { execFileSync } from 'node:child_process'
import { createHash, createPublicKey, verify } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, '.engage')

export function parseRepo(value) {
  const m = /^(?:https:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(String(value ?? '').trim())
  if (!m) throw new Error(`Source must be "owner/repo" or a github.com URL, got "${value}".`)
  return `${m[1]}/${m[2]}`
}

export function releaseUrl(repo, version, file) {
  return version === 'latest'
    ? `https://github.com/${repo}/releases/latest/download/${file}`
    : `https://github.com/${repo}/releases/download/v${String(version).replace(/^v/, '')}/${file}`
}

export function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex')
}

// Ed25519 public key (base64 SPKI DER) that release manifests are signed with. Empty until the owner runs
// `node scripts/release-keygen.mjs` and commits the printed key; while empty, signatures are not checked.
// Override with ENGAGE_RELEASE_KEY (same format). ENGAGE_REQUIRE_SIGNED=1 refuses unsigned releases; once a key is pinned that is the default (set it to 0 to opt out).
export const RELEASE_PUBLIC_KEY = 'MCowBQYDK2VwAyEAtG4wXCxz0uJzhExRfu2LRQb64tF6qfZy85a044umDwI='

/** True if sigB64 is a valid Ed25519 signature of the manifest bytes under the base64 SPKI public key. */
export function verifyManifest(manifestBytes, sigB64, publicKeyB64) {
  try {
    const key = createPublicKey({ key: Buffer.from(publicKeyB64, 'base64'), format: 'der', type: 'spki' })
    return verify(null, manifestBytes, key, Buffer.from(String(sigB64).trim(), 'base64'))
  } catch {
    return false
  }
}

/** Decides what to do with a manifest: 'verified', 'unchecked' (no key pinned), 'unsigned' (warn) or throws. */
export function checkManifestSignature(manifestBytes, sigBytes, { publicKey, requireSigned }) {
  if (!publicKey) {
    if (requireSigned) throw new Error('ENGAGE_REQUIRE_SIGNED is set but this installer has no release public key.')
    return 'unchecked'
  }
  if (!sigBytes) {
    if (requireSigned) throw new Error('Release manifest is not signed (manifest.json.sig missing).')
    return 'unsigned'
  }
  if (!verifyManifest(manifestBytes, sigBytes.toString('utf8'), publicKey)) throw new Error('Release manifest signature is invalid. Refusing to install.')
  return 'verified'
}

/** Rewrites the UPDATE_SOURCE var in a wrangler.jsonc text (adds it after ENGAGE_INSTALL). */
export function withSourceVar(text, repo) {
  const line = `"UPDATE_SOURCE": "${repo}"`
  if (/"UPDATE_SOURCE"\s*:/.test(text)) return text.replace(/"UPDATE_SOURCE"\s*:\s*"[^"]*"/, line)
  return text.replace(/("ENGAGE_INSTALL"\s*:\s*"lean")/, `$1,\n    ${line}`)
}

/** Works out this install's own repository (owner/name) from the build environment or the git remote. Best effort: returns null when unknown. */
export function detectInstallRepo(env = process.env, gitRemote = () => {
  try {
    return execFileSync('git', ['config', '--get', 'remote.origin.url'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}) {
  for (const value of [env.UPDATE_REPO, env.GITHUB_REPOSITORY, env.WORKERS_CI_REPO, gitRemote()]) {
    const m = /^(?:(?:https?:\/\/|git@)(?:[^@/]+@)?github\.com[/:])?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(String(value ?? '').trim())
    if (m) return `${m[1]}/${m[2]}`
  }
  return null
}

/** Adds UPDATE_REPO (this install's repository) to a wrangler.jsonc text unless one is already there. */
export function withInstallRepoVar(text, repo) {
  if (!repo || /"UPDATE_REPO"\s*:/.test(text)) return text
  return text.replace(/("ENGAGE_INSTALL"\s*:\s*"lean")/, `$1,\n    "UPDATE_REPO": "${repo}"`)
}

async function download(repo, version, file, token) {
  if (!token) {
    const res = await fetch(releaseUrl(repo, version, file), { redirect: 'follow' })
    if (!res.ok) throw new Error(`Could not download ${file} from ${repo} ${version} (HTTP ${res.status}).`)
    return Buffer.from(await res.arrayBuffer())
  }
  const headers = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'engage-installer' }
  const rel = await fetch(`https://api.github.com/repos/${repo}/releases/${version === 'latest' ? 'latest' : `tags/v${String(version).replace(/^v/, '')}`}`, { headers })
  if (!rel.ok) throw new Error(`Could not read the release of ${repo} (HTTP ${rel.status}). Check ENGAGE_SOURCE_TOKEN.`)
  const asset = (await rel.json()).assets?.find((a) => a.name === file)
  if (!asset) throw new Error(`Release has no ${file}.`)
  const res = await fetch(asset.url, { headers: { ...headers, accept: 'application/octet-stream' }, redirect: 'follow' })
  if (!res.ok) throw new Error(`Could not download ${file} (HTTP ${res.status}).`)
  return Buffer.from(await res.arrayBuffer())
}

async function main() {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'engage.config.json'), 'utf8'))
  const repo = parseRepo(process.env.ENGAGE_SOURCE || config.source || 'asticore/engage')
  const version = String(config.version || 'latest')
  const token = (process.env.ENGAGE_SOURCE_TOKEN || '').trim()
  console.log(`Installing Engage ${version} from ${repo}`)

  const manifestBytes = await download(repo, version, 'manifest.json', token)
  const manifest = JSON.parse(manifestBytes.toString('utf8'))
  const pinned = manifest.version
  // Sign check: the manifest carries the checksums, so signing it covers worker.js and the assets archive.
  // Fetch the signature from the pinned version so "latest" cannot mix two releases.
  // Only a plain "not found" means the release is unsigned. Any other failure (network, rate limit) stops the install,
  // so an attacker who can break the download cannot strip the signature.
  let sig = null
  try {
    sig = await download(repo, pinned, 'manifest.json.sig', token)
  } catch (error) {
    if (!/HTTP 404/.test(String(error?.message))) throw error
  }
  const publicKey = (process.env.ENGAGE_RELEASE_KEY || RELEASE_PUBLIC_KEY).trim()
  const signature = checkManifestSignature(manifestBytes, sig, {
    publicKey,
    // With a key pinned, an unsigned release is refused unless the owner sets ENGAGE_REQUIRE_SIGNED=0.
    requireSigned: process.env.ENGAGE_REQUIRE_SIGNED === '1' || (Boolean(publicKey) && process.env.ENGAGE_REQUIRE_SIGNED !== '0'),
  })
  if (signature === 'unsigned') console.warn('Warning: this release has no signature. Only checksums from the same release were checked.')
  if (signature === 'verified') console.log('Release signature verified.')
  const worker = await download(repo, pinned, manifest.assets.worker, token)
  const assets = await download(repo, pinned, manifest.assets.assetsArchive, token)
  // Both checksums are always required: a manifest with them stripped must not skip the file checks.
  if (!manifest.assets.workerSha256 || sha256(worker) !== manifest.assets.workerSha256) throw new Error('worker.js failed its checksum.')
  if (!manifest.assets.assetsSha256 || sha256(assets) !== manifest.assets.assetsSha256) throw new Error('assets archive failed its checksum.')

  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(OUT, 'worker.js'), worker)
  fs.writeFileSync(path.join(OUT, 'assets.tar.gz'), assets)
  execFileSync('tar', ['-xzf', path.join(OUT, 'assets.tar.gz'), '-C', path.join(OUT, 'assets')])
  fs.rmSync(path.join(OUT, 'assets.tar.gz'))
  fs.writeFileSync(path.join(OUT, 'installed.json'), JSON.stringify({ source: repo, version: pinned, workerGzipKiB: manifest.workerGzipKiB }, null, 2))

  const wrangler = path.join(ROOT, 'wrangler.jsonc')
  const installRepo = process.env.UPDATE_REPO ? null : detectInstallRepo()
  fs.writeFileSync(wrangler, withInstallRepoVar(withSourceVar(fs.readFileSync(wrangler, 'utf8'), repo), installRepo))
  if (installRepo) console.log(`One click updates: UPDATE_REPO set to ${installRepo}. Add the UPDATE_GITHUB_TOKEN secret (Contents read and write) in the admin popup.`)
  console.log(`Installed ${pinned} (worker ${manifest.workerGzipKiB} KiB gzip).`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
