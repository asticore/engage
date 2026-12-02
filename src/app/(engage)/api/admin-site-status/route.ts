import { isSignedInAdmin } from '@/features/site/pages'
import { isStaging } from '@/features/site/staging'

export const dynamic = 'force-dynamic'

/** GET: whether this host is a staging site (environment setting, read-only). Signed-in admins only. */
export async function GET(): Promise<Response> {
  if (!(await isSignedInAdmin())) return Response.json({ error: 'Not allowed.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  return Response.json({ staging: isStaging() }, { headers: { 'Cache-Control': 'no-store' } })
}
