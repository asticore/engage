import * as catchAll from '../../[...slug]/route'
import { describeForm, authoriseKey } from '@/features/forms/dataApi'
import { FORMS_SLUG } from '@/features/forms/slugs'
import type { FormDoc } from '@/features/forms/types'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'

/** True when the request presents an API key, so it is a data-API call rather than a signed-in admin's REST read. */
function presentsApiKey(request: Request): boolean {
  return /^bearer\s/i.test(request.headers.get('authorization') ?? '') || Boolean(request.headers.get('x-api-key'))
}

/**
 * GET /api/forms/:id - with an API key, the form's field definitions for the forms:read scope (see dataApi.ts).
 * Without one it is the ordinary REST read (session and collection access), which the builder's form panel uses.
 * Answering every keyless read with 401 made the admin's session watch send a signed-in person to the login page.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!presentsApiKey(request)) {
    const { id } = await context.params
    return catchAll.GET(request, { params: Promise.resolve({ slug: [FORMS_SLUG, id] }) })
  }
  try {
    const engine = await getEngine()
    const auth = await authoriseKey(engine as never, request, 'forms')
    if (!auth.ok) return auth.response
    const { id } = await context.params
    if (!/^\d{1,12}$/.test(id)) return Response.json({ error: 'Form not found.' }, { status: 404 })
    const form = (await engine.findByID({ collection: FORMS_SLUG, id: Number(id), depth: 0, overrideAccess: true }).catch((): null => null)) as FormDoc | null
    if (!form) return Response.json({ error: 'Form not found.' }, { status: 404 })
    return Response.json(describeForm(form), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('forms GET error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * This folder shadows the catch-all REST route for /api/forms/:id, so any other method would answer 405.
 * PATCH, POST, DELETE and PUT go to the catch-all handlers, so deleting or saving a form works as for every other collection.
 */
type Context = { params: Promise<{ id: string }> }
const toCatchAll = (handler: (request: Request, args: { params: Promise<{ slug: string[] }> }) => Promise<Response> | Response) =>
  async (request: Request, context: Context): Promise<Response> => {
    const { id } = await context.params
    return handler(request, { params: Promise.resolve({ slug: [FORMS_SLUG, id] }) })
  }
export const PATCH = toCatchAll(catchAll.PATCH)
export const POST = toCatchAll(catchAll.POST)
export const DELETE = toCatchAll(catchAll.DELETE)
export const PUT = toCatchAll(catchAll.PUT)
