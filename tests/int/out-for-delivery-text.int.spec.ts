import { describe, expect, it, vi } from 'vitest'

const loadSmsSettings = vi.fn()
vi.mock('@/features/email/connectionLoad', () => ({ loadSmsSettings: (...a: unknown[]) => loadSmsSettings(...a) }))
const sendSms = vi.fn(async () => ({ ok: true }))
vi.mock('@/features/sms/index', () => ({ sendSms: (...a: unknown[]) => sendSms(...(a as [])) }))

import { outForDeliveryTextBody, sendOutForDeliveryText } from '@/features/sms/shippedText'

const engine = { findGlobal: async () => ({ siteName: 'Shop' }) } as never
const order = { orderNumber: '1042', shippingAddress: { phone: '+61400000000' } }

describe('out for delivery text', () => {
  it('body names the order and the tracking link', () => {
    expect(outForDeliveryTextBody(order, { trackingUrl: 'https://t.example/1' }, 'Shop')).toBe('Shop: Your order #1042 is out for delivery today. Track it: https://t.example/1')
  })
  it('is off by default and when Twilio is not set up', async () => {
    loadSmsSettings.mockResolvedValueOnce({ outForDeliveryText: false })
    expect(await sendOutForDeliveryText(engine, order, {})).toMatchObject({ ok: false, reason: 'off' })
    loadSmsSettings.mockResolvedValueOnce(null)
    expect(await sendOutForDeliveryText(engine, order, {})).toMatchObject({ ok: false, reason: 'off' })
    expect(sendSms).not.toHaveBeenCalled()
  })
  it('sends when on and the order has a valid phone; skips without one', async () => {
    loadSmsSettings.mockResolvedValue({ outForDeliveryText: true })
    expect(await sendOutForDeliveryText(engine, order, {})).toMatchObject({ ok: true })
    expect(sendSms).toHaveBeenCalledTimes(1)
    expect(await sendOutForDeliveryText(engine, { orderNumber: '1' }, {})).toMatchObject({ ok: false, reason: 'no-phone' })
  })
})
