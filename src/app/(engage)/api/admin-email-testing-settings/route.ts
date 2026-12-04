import { NextResponse } from 'next/server'

import { getAdminSessionUser, hasAdminPanelAccess, isAdminUser } from '@/admin/auth'
import { getEngine } from '@/lib/engine'
import { readEmailTestingSettings } from '@/features/email/connectionRead'
import { EMAIL_TEMPLATE_DEFAULTS } from '@/features/email/templateDefaults'
import { TEMPLATE_LABELS } from '@/features/email/testSamples'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * GET: what the static Email testing screen (/admin-static/email-testing.html) needs to draw itself. The same
 * settings the server-rendered screen reads, plus the template list the "Email to test" menu offers. Admins only.
 * The tests themselves still go through /api/admin-email-test-run.
 */
export async function GET(): Promise<Response> {
  try {
    // The session lookup alone: no per-collection access checks are needed to tell an admin from anyone else.
    const user = await getAdminSessionUser()
    if (!user || !hasAdminPanelAccess(user)) return NextResponse.json({ error: 'unauthorised' }, { status: 401, headers: NO_STORE })
    if (!isAdminUser(user)) return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: NO_STORE })

    const engine = await getEngine()
    const settings = await readEmailTestingSettings(engine as unknown as Parameters<typeof readEmailTestingSettings>[0])
    const adminEmail = typeof (user as { email?: unknown }).email === 'string' ? (user as { email: string }).email : null
    const templates = Object.keys(EMAIL_TEMPLATE_DEFAULTS).map((key) => ({ key, label: TEMPLATE_LABELS[key] ?? key }))

    return NextResponse.json(
      {
        summary: settings.summary,
        smsConnected: settings.smsConnected,
        smsLabel: settings.smsLabel,
        fromEmail: settings.fromEmail,
        testRecipient: settings.testRecipient,
        adminEmail,
        templates,
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error('admin-email-testing-settings GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE })
  }
}
