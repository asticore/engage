import { describe, expect, it, vi } from 'vitest'

const sendSms = vi.fn(async () => ({ ok: true }))
vi.mock('@/features/sms/index', () => ({ sendSms: (...a: unknown[]) => sendSms(...(a as [])) }))

import { outForDeliveryTextBody, sendOutForDeliveryText } from '@/features/sms/shippedText'

let switches: Record<string, unknown> = {}
const engine = { findGlobal: async ({ slug }: { slug: string }) => (slug === 'shop-extra-settings' ? switches : { siteName: 'Shop' }) } as never
const order = { orderNumber: '1042', shippingAddress: { phone: '+61400000000' } }

describe('out for delivery text', () => {
  it('body names the order and the tracking link', () => {
    expect(outForDeliveryTextBody(order, { trackingUrl: 'https://t.example/1' }, 'Shop')).toBe('Shop: Your order #1042 is out for delivery today. Track it: https://t.example/1')
  })
  it('is off when Shop switches turn it off', async () => {
    switches = { trackingSms: false }
    expect(await sendOutForDeliveryText(engine, order, {})).toMatchObject({ ok: false, reason: 'off' })
    expect(sendSms).not.toHaveBeenCalled()
  })
  it('sends by default when the order has a valid phone; skips without one', async () => {
    switches = {}
    expect(await sendOutForDeliveryText(engine, order, {})).toMatchObject({ ok: true })
    expect(sendSms).toHaveBeenCalledTimes(1)
    expect(await sendOutForDeliveryText(engine, { orderNumber: '1' }, {})).toMatchObject({ ok: false, reason: 'no-phone' })
  })
})
