export const dynamic = 'force-dynamic'

/** GET: liveness probe for uptime monitors. Public, reads nothing, reveals nothing but that the Worker answers. */
export async function GET(): Promise<Response> {
  return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function HEAD(): Promise<Response> {
  return new Response(null, { status: 200, headers: { 'Cache-Control': 'no-store' } })
}
