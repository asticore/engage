'use client'

import { useEffect, useState } from 'react'

import { AutoUpdateSettings } from './AutoUpdateSettings'

type Check = {
  current: string
  latest: string | null
  updateAvailable: boolean
  oneClick?: boolean
  missing?: ('repo' | 'token')[]
  repo?: string | null
  lean?: boolean
  links?: { sameRepo: boolean }
  manifest?: { notes: string; requiresMigration: boolean; requiresWorkerUpdate?: boolean; destructive: boolean }
}

const SEEN_KEY = 'engage-update-dismissed'
const post = (url: string, body: unknown = {}): Promise<Response> =>
  fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

/** Deployed straight from the Engage repository: every deploy brings the new code, so there is nothing to connect or press. */
const selfUpdating = (c: Check): boolean => c.lean === false && c.links?.sameRepo === true

const BUILD_POLL_MS = 20_000
const BUILD_POLLS = 30

/** A new Worker release needs action only when the manifest says the Worker changed. No manifest: unknown, so ask. */
const needsWorker = (c: Check): boolean => c.updateAvailable && Boolean(c.latest) && c.manifest?.requiresWorkerUpdate !== false

/**
 * The one update popup (super admins only), with two separate actions because either can be needed without the other:
 *  - Tables: the database has migrations this code runs that are not recorded yet. One click runs them.
 *  - Code: a newer release changes the Worker. One click updates the install repository (a backup is taken first); the
 *    host then redeploys. Needs a GitHub token, entered once here.
 * Releases that change only static files (admin assets, builder scripts, Shine, Spark) reach installs through stable URLs
 * and never show anything.
 */
export function UpdateNotice() {
  const [check, setCheck] = useState<Check | null>(null)
  const [migrate, setMigrate] = useState(false)
  const [migrating, setMigrating] = useState(false)
  const [migrateMsg, setMigrateMsg] = useState('')
  const [applying, setApplying] = useState(false)
  const [codeMsg, setCodeMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmDestructive, setConfirmDestructive] = useState(false)
  const [token, setToken] = useState('')
  const [repo, setRepo] = useState('')
  const [connected, setConnected] = useState(false)
  const [forced, setForced] = useState(false)

  useEffect(() => {
    let live = true
    // While the one-time setup page is open nothing is offered here (tables or code): setup runs first so the two never conflict.
    const setupOpen = fetch('/api/admin-setup?scope=install', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<{ locked?: boolean }>) : null))
      .then((body) => body !== null && body.locked === false)
      .catch((): boolean => false)
    fetch('/api/admin-engage-migrate', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<{ pending?: boolean }>) : null))
      .then(async (body) => {
        if (!live || !body?.pending) return
        if (await setupOpen) return
        if (live) setMigrate(true)
      })
      .catch((): void => undefined)
    fetch('/api/admin-update-check', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<Check>) : null))
      .then(async (body) => {
        // Opened on purpose from Settings (Site updates): show it even when no release is waiting or Later was pressed.
        const asked = new URLSearchParams(window.location.search).get('engage-update') === '1'
        if (!live || !body || (!asked && !needsWorker(body))) return
        if (await setupOpen) return
        if (!asked) {
          try {
            if (window.localStorage.getItem(SEEN_KEY) === String(body.latest)) return
          } catch {
            // Storage can be blocked; the popup then shows each visit.
          }
        }
        setForced(asked)
        if (asked && body.repo) setRepo(body.repo)
        if (!live) return
        setCheck(body)
        setConnected(Boolean(body.oneClick))
      })
      .catch((): void => undefined)
    return () => {
      live = false
    }
  }, [])

  if (!check && !migrate) return null

  const later = () => {
    try {
      if (check?.latest) window.localStorage.setItem(SEEN_KEY, check.latest)
    } catch {
      // Not remembered; fine.
    }
    setCheck(null)
    setMigrate(false)
  }

  const runMigration = async (): Promise<void> => {
    setMigrating(true)
    setMigrateMsg('')
    try {
      const res = await post('/api/admin-engage-migrate')
      if (res.ok) window.location.reload()
      else setMigrateMsg('The table update did not finish. Nothing was dropped. Try again, or restore the backup taken before the update.')
    } catch {
      setMigrateMsg('Could not reach the site. Try again.')
    }
    setMigrating(false)
  }

  const connect = async (): Promise<void> => {
    setApplying(true)
    setCodeMsg(null)
    try {
      const res = await post('/api/admin-update-connect', { token, repo })
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      if (res.ok && body.ok) {
        setConnected(true)
        setToken('')
        setCodeMsg({ ok: true, text: body.message ?? 'Connected.' })
      } else setCodeMsg({ ok: false, text: body.message ?? 'Could not connect.' })
    } catch {
      setCodeMsg({ ok: false, text: 'Could not reach the site. Try again.' })
    }
    setApplying(false)
  }

  /** The commit only starts a build. Watch for the new version so a build that fails is not mistaken for a finished update. */
  const watchBuild = async (from: string): Promise<void> => {
    for (let i = 0; i < BUILD_POLLS; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, BUILD_POLL_MS))
      const now = await fetch('/api/admin-update-check?refresh=1', { cache: 'no-store', credentials: 'same-origin' })
        .then((res) => (res.ok ? (res.json() as Promise<Check>) : null))
        .catch((): null => null)
      if (now && now.current !== from) {
        setCodeMsg({ ok: true, text: `Updated to ${now.current}. Reload the page. If tables need updating, this window will say so.` })
        return
      }
    }
    setCodeMsg({ ok: false, text: `This site still runs ${from}. The build may have failed: in the Cloudflare dashboard open Workers, this site, Builds, and read the latest log.` })
  }

  const updateCode = async (skipBackup = false, force = false): Promise<void> => {
    setApplying(true)
    setCodeMsg(null)
    try {
      const res = await post('/api/admin-update-apply', { skipBackup, confirmDestructive, force })
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; needsBackupChoice?: boolean }
      if (!res.ok && body.needsBackupChoice) setCodeMsg({ ok: false, text: `${body.message ?? 'The safety backup did not finish.'} Fix the backup destination in Settings, or press Update again to continue without one.` })
      else {
        setCodeMsg({ ok: res.ok && body.ok === true, text: body.message ?? 'The update did not start.' })
        if (res.ok && body.ok && !force && check && needsWorker(check)) void watchBuild(check.current)
      }
      if (!res.ok && body.needsBackupChoice) setCodeMsg((m) => (m ? { ...m, ok: false } : m))
    } catch {
      setCodeMsg({ ok: false, text: 'Could not reach the site. Try again.' })
    }
    setApplying(false)
  }

  const destructive = Boolean(check?.manifest?.destructive)
  return (
    <div role="dialog" aria-label="Updates" data-testid="update-notice" style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 1000, width: 'min(360px, calc(100vw - 32px))', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', overflowWrap: 'anywhere', boxSizing: 'border-box' }} className="card">
      <div className="card-body stack">
        {migrate ? (
          <div className="stack" data-testid="update-tables">
            <strong data-testid="migration-bar">Tables need updating</strong>
            <span className="text-muted">Your database is behind this version. Creating and updating tables keeps existing data.</span>
            {migrateMsg ? <span role="alert">{migrateMsg}</span> : null}
            <div className="cluster">
              <button type="button" className="btn" disabled={migrating} onClick={() => void runMigration()}>{migrating ? 'Updating tables…' : 'Update tables'}</button>
            </div>
          </div>
        ) : null}
        {check ? (
          <div className="stack" data-testid="update-code">
            <strong>{needsWorker(check) ? `Engage ${check.latest} is ready for this site` : 'Site updates'}</strong>
            <span className="text-muted">{selfUpdating(check) ? `This site runs ${check.current}. It is deployed straight from the Engage repository, so each deploy updates it. There is nothing to connect.` : needsWorker(check) || !forced ? `This site runs ${check.current}. Updating changes the code of this site; tables are updated separately.` : `This site runs ${check.current}, the latest version.${connected ? '' : ' Connect GitHub now and later updates take one click.'}`}</span>
            {check.manifest?.notes ? <span className="text-muted" data-testid="update-notice-notes" style={{ whiteSpace: 'pre-wrap' }}>{check.manifest.notes.slice(0, 400)}</span> : null}
            {destructive ? (
              <label className="cluster" data-testid="update-notice-destructive">
                <input type="checkbox" checked={confirmDestructive} onChange={(e) => setConfirmDestructive(e.target.checked)} />
                <span>This release changes existing data. A backup is taken first. I understand.</span>
              </label>
            ) : null}
            {selfUpdating(check) ? null : !connected ? (
              <div className="stack" data-testid="update-connect">
                <span className="text-muted">One time setup, two things. {check.missing?.includes('repo') === false && check.repo ? <>Your install repository is already set: <strong>{check.repo}</strong>. </> : 'Your install repository (owner/name) is not set yet; type it below or limit the token to that one repository. '}Now paste a GitHub token: fine-grained, this repository only, <strong>Contents: Read and write</strong> (read only will not work). It is stored encrypted on this site.</span>
                <details data-testid="update-token-help">
                  <summary>How to create the token</summary>
                  <ol className="stack text-muted" style={{ paddingLeft: 18, margin: '8px 0 0' }}>
                    <li>On GitHub open Settings, Developer settings, Personal access tokens, Fine-grained tokens, then Generate new token.</li>
                    <li>Name it (for example engage-updates) and set an expiry.</li>
                    <li>Resource owner: your account or organisation that owns the install repository.</li>
                    <li>Repository access: Only select repositories, then choose only your install repository.</li>
                    <li>Repository permissions: set Contents to Read and write. Leave everything else as it is (Metadata read is added automatically).</li>
                    <li>Click Generate token, copy it once, and paste it below. Never share it in chat or email.</li>
                    <li>Repository (owner/name) can stay blank when the token reaches only that one repository.</li>
                  </ol>
                </details>
                <input className="input" type="password" autoComplete="off" placeholder="GitHub token" value={token} onChange={(e) => setToken(e.target.value)} />
                <input className="input" type="text" autoComplete="off" placeholder={check.missing?.includes('repo') === false ? 'Repository (already set)' : 'Repository (owner/name), optional'} value={repo} onChange={(e) => setRepo(e.target.value)} />
                <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Open GitHub: new fine-grained token</a>
                <div className="cluster">
                  <button type="button" className="btn" disabled={applying || !token.trim()} onClick={() => void connect()}>{applying ? 'Checking…' : 'Connect'}</button>
                </div>
              </div>
            ) : (
              <div className="cluster">
                <button type="button" className="btn" disabled={applying || !needsWorker(check) || (destructive && !confirmDestructive)} onClick={() => void updateCode(codeMsg?.ok === false && /without one/.test(codeMsg.text))}>{applying ? 'Updating…' : 'Update site code'}</button>
                <button type="button" className="btn" data-testid="force-update" disabled={applying || (destructive && !confirmDestructive)} title="Reinstall this version and rebuild the site, even when it is already up to date." onClick={() => void updateCode(false, true)}>Force update</button>
              </div>
            )}
            {connected ? <AutoUpdateSettings /> : null}
            {codeMsg ? <span role="status" className={codeMsg.ok ? 'text-muted' : 'badge'}>{codeMsg.text}</span> : null}
          </div>
        ) : null}
        <div className="cluster">
          <button type="button" className="btn" onClick={later}>Later</button>
        </div>
      </div>
    </div>
  )
}
