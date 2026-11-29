import { describe, expect, it, vi } from 'vitest'

vi.mock('@/features/email', () => ({ sendEmail: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/features/email/templateLoad', async () => {
  const { EMAIL_TEMPLATE_DEFAULTS } = await import('@/features/email/templateDefaults')
  const { fillTemplate, textToHtml } = await import('@/features/email/renderTemplate')
  return {
    renderEmailTemplate: async (key: keyof typeof EMAIL_TEMPLATE_DEFAULTS, values: Record<string, string>) => {
      const t = EMAIL_TEMPLATE_DEFAULTS[key]
      const text = fillTemplate(t.body, values)
      return { subject: fillTemplate(t.subject, values), text, html: textToHtml(text) }
    },
  }
})

import { EMAIL_TEMPLATE_DEFAULTS } from '@/features/email/templateDefaults'
import { recordTracking, type TrackEngine } from '@/features/ecommerce/server/tracking'

type Doc = Record<string, unknown>
const engineFor = (order: Doc): TrackEngine & { order: Doc } =>
  ({
    order,
    findByID: async () => order,
    find: async () => ({ docs: [] as Doc[] }),
    findGlobal: async () => ({}),
    update: async ({ data }: { data: Doc }) => Object.assign(order, data),
  }) as never

describe('tracking completes the order', () => {
  it('the three tracking emails have editable built-in wording', () => {
    for (const k of ['trackingOutForDelivery', 'trackingDelivered', 'trackingException'] as const) {
      expect(EMAIL_TEMPLATE_DEFAULTS[k].subject).toContain('{{order_id}}')
    }
  })

  it('sets completed once every parcel is delivered', async () => {
    const order = { id: 1, status: 'processing', customerEmail: 'a@b.c', shipments: [{ trackingNumber: 'A' }, { trackingNumber: 'B' }] }
    const engine = engineFor(order)
    await recordTracking(engine, 1, 'A', { status: 'delivered', events: [] })
    expect(order.status).toBe('processing')
    await recordTracking(engine, 1, 'B', { status: 'delivered', events: [] })
    expect(order.status).toBe('completed')
  })

  it('leaves a refunded order alone', async () => {
    const order = { id: 2, status: 'refunded', shipments: [{ trackingNumber: 'A' }] }
    await recordTracking(engineFor(order), 2, 'A', { status: 'delivered', events: [] })
    expect(order.status).toBe('refunded')
  })
})
