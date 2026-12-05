// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { CLOUDFLARE_TOKEN_LINK, listCloudflareZones, verifyCloudflareToken } from '@/features/setup/cloudflareLogin'
import { cleanClientId, listWritableRepos, pollDeviceFlow, startDeviceFlow } from '@/features/setup/githubLogin'

const reply = (body: unknown, status = 200) => async (): Promise<Response> => new Response(JSON.stringify(body), { status })

describe('GitHub sign-in', () => {
  it('accepts only a plain client id', () => {
    expect(cleanClientId('Iv1.abcdef123456')).toBe('Iv1.abcdef123456')
    expect(cleanClientId('x y')).toBe('')
    expect(cleanClientId(undefined)).toBe('')
  })
  it('starts the device flow and refuses a foreign verification address', async () => {
    const ok = await startDeviceFlow('Iv1.abcdef123456', reply({ device_code: 'd', user_code: 'ABCD-1234', verification_uri: 'https://github.com/login/device', interval: 5, expires_in: 900 }))
    expect(ok?.userCode).toBe('ABCD-1234')
    const bad = await startDeviceFlow('Iv1.abcdef123456', reply({ device_code: 'd', user_code: 'X', verification_uri: 'https://evil.example/device' }))
    expect(bad).toBeNull()
  })
  it('maps poll answers', async () => {
    expect(await pollDeviceFlow('id', 'd', reply({ access_token: 't' }))).toEqual({ status: 'ok', token: 't' })
    expect((await pollDeviceFlow('id', 'd', reply({ error: 'authorization_pending' }))).status).toBe('pending')
    expect((await pollDeviceFlow('id', 'd', reply({ error: 'access_denied' }))).status).toBe('denied')
    expect((await pollDeviceFlow('id', 'd', reply({ error: 'expired_token' }))).status).toBe('expired')
  })
  it('lists only repositories the person can write to', async () => {
    const repos = await listWritableRepos('t', reply([{ full_name: 'a/b', permissions: { push: true } }, { full_name: 'a/c', permissions: { push: false } }]))
    expect(repos).toEqual(['a/b'])
  })
})

describe('Cloudflare connection', () => {
  it('has a pre-filled token link', () => {
    expect(CLOUDFLARE_TOKEN_LINK.startsWith('https://dash.cloudflare.com/profile/api-tokens?')).toBe(true)
  })
  it('verifies an active token only', async () => {
    expect(await verifyCloudflareToken('t', reply({ success: true, result: { status: 'active' } }))).toBe(true)
    expect(await verifyCloudflareToken('t', reply({ success: true, result: { status: 'expired' } }))).toBe(false)
    expect(await verifyCloudflareToken('t', reply({}, 401))).toBe(false)
  })
  it('lists zones with valid ids', async () => {
    const id = 'a'.repeat(32)
    const zones = await listCloudflareZones('t', reply({ result: [{ id, name: 'x.com', account: { name: 'Acme' } }, { id: 'bad', name: 'y.com' }] }))
    expect(zones).toEqual([{ id, name: 'x.com', account: 'Acme' }])
  })
})
