import { describe, expect, it } from 'vitest'

import { AUTOMATION_EVENTS, blankAutomation, describeTiming, offsetMinutes, parseAutomation, parseAutomationList, smsLength } from '@/features/emailAutomations/model'
import { CLIENTS, clientPreviewHtml, clientReport, fillSample, smsPreviewLines } from '@/features/emailAutomations/clients'
import { renderEmailHtml } from '@/features/email/design'
import { renderAutoEmail } from '@/features/emailAutomations/blocks'
import { DEFAULT_EMAIL_BRAND } from '@/features/email/design/brand'
import { comingSoonState } from '@/features/saas/availability'
import { flowSentence } from '@/features/approval/flowSummary'
import { emptyDraft, emptyStep } from '@/features/approval/workflowForm'

const email = () => ({ ...blankAutomation('email'), name: 'Reminder', subject: 'Hi {{name}}' })

describe('Email template timing', () => {
  it('describes before, after and at the time', () => {
    expect(describeTiming({ event: 'booking.start', offset: { direction: 'before', amount: 2, unit: 'days' } })).toBe('Sent 2 days before: the day or time of a booking')
    expect(describeTiming({ event: 'checkout.completed', offset: { direction: 'after', amount: 1, unit: 'weeks' } })).toBe('Sent 1 week after: checkout is completed')
    expect(describeTiming({ event: 'checkout.completed', offset: { direction: 'at', amount: 0, unit: 'days' } })).toBe('Sent straight away when checkout is completed')
  })
  it('turns an offset into minutes, negative before the event', () => {
    expect(offsetMinutes({ direction: 'before', amount: 2, unit: 'days' })).toBe(-2880)
    expect(offsetMinutes({ direction: 'after', amount: 1, unit: 'weeks' })).toBe(10080)
    expect(offsetMinutes({ direction: 'at', amount: 5, unit: 'hours' })).toBe(0)
  })
})

describe('parseAutomation', () => {
  it('accepts a valid email and drops unknown fields', () => {
    const parsed = parseAutomation({ ...email(), extra: 'x' })
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.automation).not.toHaveProperty('extra')
  })
  it('refuses before on an event with no future date', () => {
    const parsed = parseAutomation({ ...email(), event: 'checkout.completed', offset: { direction: 'before', amount: 1, unit: 'days' } })
    expect(parsed).toMatchObject({ ok: false })
  })
  it('allows before on a dated event, and needs an amount', () => {
    expect(parseAutomation({ ...email(), event: 'booking.start', offset: { direction: 'before', amount: 3, unit: 'days' } }).ok).toBe(true)
    expect(parseAutomation({ ...email(), event: 'booking.start', offset: { direction: 'before', amount: 0, unit: 'days' } }).ok).toBe(false)
  })
  it('needs a name, a known event and a subject', () => {
    expect(parseAutomation({ ...email(), name: ' ' }).ok).toBe(false)
    expect(parseAutomation({ ...email(), event: 'nope' }).ok).toBe(false)
    expect(parseAutomation({ ...email(), subject: '' }).ok).toBe(false)
  })
  it('checks a text message and ignores blocks', () => {
    expect(parseAutomation({ ...blankAutomation('sms'), name: 'T', sms: '' }).ok).toBe(false)
    const ok = parseAutomation({ ...blankAutomation('sms'), name: 'T', sms: 'Hi {{name}}. Reply STOP to opt out.' })
    expect(ok.ok && ok.automation.blocks).toEqual([])
  })
  it('refuses unsafe links inside the design', () => {
    const bad = { ...email(), blocks: [{ type: 'button', label: 'Go', url: 'javascript:alert(1)', align: 'center' }] }
    expect(parseAutomation(bad).ok).toBe(false)
  })
  it('keeps a stored list but skips broken and repeated items', () => {
    const a = email()
    expect(parseAutomationList(JSON.stringify([a, a, { id: 'x' }, 7]))).toHaveLength(1)
    expect(parseAutomationList('not json')).toEqual([])
  })
})

describe('Event catalogue', () => {
  it('has unique keys and every event offers merge tags', () => {
    const keys = AUTOMATION_EVENTS.map((e) => e.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const event of AUTOMATION_EVENTS) expect(event.tags).toContain('name')
  })
})

describe('Text messages', () => {
  it('counts segments, and unicode shortens them', () => {
    expect(smsLength('')).toEqual({ chars: 0, segments: 0, unicode: false })
    expect(smsLength('a'.repeat(160)).segments).toBe(1)
    expect(smsLength('a'.repeat(161)).segments).toBe(2)
    expect(smsLength('Hi 😀')).toMatchObject({ unicode: true, segments: 1 })
    expect(smsLength('😀'.repeat(71)).segments).toBe(2)
  })
  it('fills sample values and wraps lines for the phone', () => {
    expect(fillSample('Hi {{name}} {{nope}}', { name: 'Sam' })).toBe('Hi Sam [nope]')
    expect(smsPreviewLines('one two three', 7)).toEqual(['one two', 'three'])
  })
})

describe('Mail app compatibility', () => {
  const html = renderAutoEmail(email().blocks, DEFAULT_EMAIL_BRAND)
  it('lists each app with its width', () => {
    expect(CLIENTS.map((c) => c.id)).toContain('outlook-windows')
    for (const c of CLIENTS) expect(c.width).toBeGreaterThan(300)
  })
  it('Outlook Windows loses rounded corners, max-width and the style block', () => {
    const sample = '<style>.a{}</style><td style="border-radius:6px;max-width:600px;color:red">x</td>'
    const out = clientPreviewHtml(sample, 'outlook-windows', false)
    expect(out).not.toContain('border-radius')
    expect(out).not.toContain('max-width')
    expect(out).not.toContain('<style>')
    expect(out).toContain('color:red')
  })
  it('dark mode adds a dark page for most apps', () => {
    expect(clientPreviewHtml(html, 'gmail', true)).toContain('#1d1d1f')
    expect(clientPreviewHtml(html, 'gmail', false)).not.toContain('#1d1d1f')
  })
  it('reports button, image and column limits per app', () => {
    const blocks = [
      { type: 'button' as const, label: 'View order', url: 'https://example.com', align: 'center' as const },
      { type: 'image' as const, src: 'https://example.com/a.jpg', alt: '', width: 600 },
      { type: 'columns2' as const, left: [] as never[], right: [] as never[] },
    ]
    const issues = clientReport(blocks, renderEmailHtml(blocks, DEFAULT_EMAIL_BRAND))
    expect(issues.some((i) => i.clientId === 'outlook-windows' && /square/.test(i.message))).toBe(true)
    expect(issues.some((i) => i.clientId === 'android-gmail' && i.level === 'warn')).toBe(true)
    expect(issues.some((i) => i.clientId === 'outlook-windows' && /columns/.test(i.message))).toBe(true)
  })
})

describe('Coming soon is set by the hosted service', () => {
  it('shows Coming soon unless the service hides it', () => {
    expect(comingSoonState('approvalLeaverCover', undefined)).toBe('coming-soon')
    expect(comingSoonState('approvalLeaverCover', '{"approvalLeaverCover":"hidden"}')).toBe('hidden')
    expect(comingSoonState('approvalLeaverCover', 'garbage')).toBe('coming-soon')
  })
})

describe('Approval flow sentence', () => {
  it('reads as when, who and what each step needs', () => {
    const draft = { ...emptyDraft(), collection: 'pages' as const, submitterRoles: ['editor'], steps: [{ ...emptyStep(), name: 'Legal', approverRoles: ['legal'], approvalsNeeded: 2 }] }
    const roles = [{ slug: 'editor', name: 'Editor', builtIn: true, canApprove: true }, { slug: 'legal', name: 'Legal', builtIn: false, canApprove: true }]
    expect(flowSentence(draft, roles)).toBe('When someone with the role Editor sends pages for review: Legal needs 2 approvals from Legal.')
  })
  it('names people, and says when there is no step', () => {
    const draft = { ...emptyDraft(), steps: [] as never[] }
    expect(flowSentence(draft, [])).toContain('add a step')
  })
})
