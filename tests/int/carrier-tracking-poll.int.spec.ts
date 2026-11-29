// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { clearOauthCache } from '@/features/ecommerce/shipping/oauth'
import { http } from '@/features/ecommerce/shipping/http'
import { getAdapter } from '@/features/ecommerce/shipping/registry'
import type { CarrierCredentials } from '@/features/ecommerce/shipping/types'

type Answer = { status: number; body: unknown }
const realFetch = http.fetch
const calls: { url: string; method: string; headers: Record<string, string>; body: string | null }[] = []

function route(routes: Record<string, Answer>): void {
  http.fetch = async (url, init) => {
    calls.push({ url, method: init?.method ?? 'GET', headers: (init?.headers ?? {}) as Record<string, string>, body: typeof init?.body === 'string' ? init.body : null })
    const key = Object.keys(routes).find((k) => url.startsWith(k))
    if (!key) throw new Error(`unexpected call ${url}`)
    return new Response(JSON.stringify(routes[key].body), { status: routes[key].status, headers: { 'Content-Type': 'application/json' } })
  }
}

beforeEach(() => {
  calls.length = 0
  clearOauthCache()
})
afterEach(() => {
  http.fetch = realFetch
})

const dhl: CarrierCredentials = { testMode: true, values: { apiKey: 'K', apiSecret: 'S', accountNumber: '1' } }
const ups: CarrierCredentials = { testMode: true, values: { clientId: 'I', clientSecret: 'S' } }
const fedex: CarrierCredentials = { testMode: false, values: { apiKey: 'K', secretKey: 'S' } }
const aus: CarrierCredentials = { testMode: false, values: { accountNumber: '123', apiKey: 'K', apiPassword: 'P' } }

describe('carrier tracking calls', () => {
  it('DHL: reads checkpoints oldest first and returns null on 404', async () => {
    route({ 'https://express.api.dhl.com/mydhlapi/test/shipments/JD01/tracking': { status: 200, body: { shipments: [{ status: 'transit', events: [{ date: '2026-11-02', time: '10:00:00', description: 'Delivered', serviceArea: [{ description: 'Perth' }] }, { date: '2026-11-01', time: '09:00:00', description: 'Picked up' }] }] } } })
    const res = await getAdapter('dhl')!.track!(dhl, { trackingNumber: 'JD01' })
    expect(res?.events.map((e) => e.text)).toEqual(['Picked up', 'Delivered'])
    expect(res?.events[1].location).toBe('Perth')
    route({ 'https://express.api.dhl.com': { status: 404, body: {} } })
    expect(await getAdapter('dhl')!.track!(dhl, { trackingNumber: 'x' })).toBeNull()
  })

  it('UPS: signs in then maps activity and the delivered type', async () => {
    route({
      'https://wwwcie.ups.com/security/v1/oauth/token': { status: 200, body: { access_token: 'T', expires_in: 3600 } },
      'https://wwwcie.ups.com/api/track/v1/details/1Z9': { status: 200, body: { trackResponse: { shipment: [{ package: [{ activity: [{ status: { type: 'D', description: 'Delivered' }, date: '20261102', time: '101500', location: { address: { city: 'Perth', country: 'AU' } } }, { status: { type: 'I', description: 'Departed facility' }, date: '20261101', time: '230000' }] }] }] } } },
    })
    const res = await getAdapter('ups')!.track!(ups, { trackingNumber: '1Z9' })
    expect(res?.status).toBe('Delivered')
    expect(res?.events[0].text).toBe('Departed facility')
    expect(res?.events[1].at).toBe('2026-11-02T10:15:00')
    expect(calls.find((c) => c.url.includes('/details/'))?.headers.Authorization).toBe('Bearer T')
  })

  it('FedEx: posts the tracking number and maps scan events', async () => {
    route({
      'https://apis.fedex.com/oauth/token': { status: 200, body: { access_token: 'T', expires_in: 3600 } },
      'https://apis.fedex.com/track/v1/trackingnumbers': { status: 200, body: { output: { completeTrackResults: [{ trackResults: [{ latestStatusDetail: { description: 'Delivered' }, scanEvents: [{ date: '2026-11-02T10:00:00+10:00', eventDescription: 'Delivered', scanLocation: { city: 'PERTH', countryCode: 'AU' } }] }] }] } } },
    })
    const res = await getAdapter('fedex')!.track!(fedex, { trackingNumber: '7770' })
    expect(res?.status).toBe('Delivered')
    expect(JSON.parse(calls.find((c) => c.url.endsWith('/trackingnumbers'))!.body!).trackingInfo[0].trackingNumberInfo.trackingNumber).toBe('7770')
  })

  it('Australia Post: sends the account number and maps events', async () => {
    route({ 'https://digitalapi.auspost.com.au/shipping/v1/track': { status: 200, body: { tracking_results: [{ trackable_items: [{ status: 'Delivered', events: [{ date: '2026-11-02T10:00:00+10:00', description: 'Delivered', location: 'PERTH WA' }] }] }] } } })
    const res = await getAdapter('auspost')!.track!(aus, { trackingNumber: 'AP1' })
    expect(res?.events[0].location).toBe('PERTH WA')
    expect(calls[0].headers['account-number']).toBe('123')
  })

  it('a failed call throws so the poller skips the parcel', async () => {
    route({ 'https://express.api.dhl.com': { status: 500, body: {} } })
    await expect(getAdapter('dhl')!.track!(dhl, { trackingNumber: 'x' })).rejects.toThrow(/problem/)
  })
})
