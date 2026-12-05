import { getCloudflareContext } from '@opennextjs/cloudflare'
import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { cleanClientId, listWritableRepos, pollDeviceFlow, startDeviceFlow } from '@/features/setup/githubLogin'
import { readSetup } from '@/features/setup/wizardStore'
import { readStoredToken, saveRepoOnly, saveTokenOnly, verifyConnection } from '@/features/updates/connection'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

/** GET: whether GitHub sign-in is available on this site (a GITHUB_CLIENT_ID is set). Admins only. */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
  return json({ ok: true, login: Boolean(cleanClientId(process.env.GITHUB_CLIENT_ID)) })
}

/**
 * POST { action }: 'start' gets a sign-in code, 'poll' { deviceCode } waits for the approval and keeps the token encrypted on the
 * server (never sent to the browser), 'repos' lists the repositories the person can write to, 'select' { repo } checks it is an
 * Engage install repository and finishes the connection. Refused once the install wizard is locked.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return json({ ok: false, error: originRefusal }, 403)
    const context = await getAdminContext()
    if (!context.user || !context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
    if ((await readSetup('install'))?.status === 'complete') return json({ ok: false, locked: true, error: 'Setup is locked. Use Integrations.' }, 409)
    const clientId = cleanClientId(process.env.GITHUB_CLIENT_ID)
    if (!clientId) return json({ ok: false, error: 'GitHub sign-in is not set up on this site. Use a token instead.' }, 400)

    const body = (await request.json().catch((): null => null)) as { action?: string; deviceCode?: string; repo?: string } | null
    const { env } = await getCloudflareContext({ async: true })
    if (!env.D1) return json({ ok: false, error: 'No database available.' }, 500)

    if (body?.action === 'start') {
      const start = await startDeviceFlow(clientId)
      return start ? json({ ok: true, ...start }) : json({ ok: false, error: 'GitHub did not answer. Try again.' }, 502)
    }
    if (body?.action === 'poll') {
      const device = typeof body.deviceCode === 'string' ? body.deviceCode.trim() : ''
      if (!device || device.length > 200) return json({ ok: false, error: 'Start again.' }, 400)
      const result = await pollDeviceFlow(clientId, device)
      if (result.status !== 'ok') return json({ ok: true, status: result.status })
      await saveTokenOnly(env.D1, result.token)
      return json({ ok: true, status: 'ok', repos: await listWritableRepos(result.token) })
    }
    if (body?.action === 'repos') {
      const token = await readStoredToken(env.D1)
      return token ? json({ ok: true, repos: await listWritableRepos(token) }) : json({ ok: false, error: 'Sign in to GitHub first.' }, 400)
    }
    if (body?.action === 'select') {
      const token = await readStoredToken(env.D1)
      if (!token) return json({ ok: false, error: 'Sign in to GitHub first.' }, 400)
      const checked = await verifyConnection(body.repo, token)
      if (!checked.ok || !('repo' in checked)) return json({ ok: false, error: 'message' in checked ? checked.message : 'Could not check the repository.' }, 400)
      await saveRepoOnly(env.D1, checked.repo)
      return json({ ok: true, repo: checked.repo })
    }
    return json({ ok: false, error: 'Unknown action.' }, 400)
  } catch (error) {
    console.error('admin-setup-github error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'GitHub could not be connected.' }, 500)
  }
}
