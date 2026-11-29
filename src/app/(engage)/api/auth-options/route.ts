import { NextResponse } from 'next/server'

import { readAuthOptions } from '@/features/accounts/authOptions'
import { placeFromForm } from '@/features/accounts/placeMethods'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'private, no-store' }

/**
 * GET /api/auth-options?place=account|members - which sign-in methods are on for that place.
 * The sign-in screen already shows the same things; nothing here is a secret. Never cached, so the
 * Login form element can sit on a cached page and still follow the owner's settings.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const place = placeFromForm(new URL(request.url).searchParams.get('place'))
    return NextResponse.json(await readAuthOptions(await getEngine(), place), { headers: HEADERS })
  } catch {
    return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: HEADERS })
  }
}
