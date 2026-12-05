// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { CLOUDFLARE_TOKEN_LINK, listCloudflareZones, verifyCloudflareToken } from '@/features/setup/cloudflareLogin'

const reply = (body: unknown, status = 200) => async (): Promise<Response> => new Response(JSON.stringify(body), { status })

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
