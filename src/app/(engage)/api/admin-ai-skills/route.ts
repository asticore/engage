import { NextResponse } from 'next/server'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { SKILL_NAME_MAX, SKILL_TEXT_MAX, SKILLS_MAX } from '@/features/ai/writing/skills'
import { readSkills, saveSkills } from '@/features/ai/writing/store'
import { clientKey, hit } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** GET: the saved skills. POST { skills }: replaces them. Admin only. */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  return json({ skills: await readSkills() })
}

export async function POST(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  if (hit(`admin-ai-skills:${clientKey(request)}`, 20).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
  const body = (await request.json().catch((): null => null)) as { skills?: unknown } | null
  if (!Array.isArray(body?.skills)) return json({ error: 'Send the skills as a list.' }, 400)
  if (body.skills.length > SKILLS_MAX) return json({ error: `Keep it to ${SKILLS_MAX} skills.` }, 400)
  const complete = (s: unknown): boolean => {
    const v = (s ?? {}) as { name?: unknown; instructions?: unknown }
    return typeof v.name === 'string' && typeof v.instructions === 'string' && !!v.name.trim() && !!v.instructions.trim() && v.name.length <= SKILL_NAME_MAX && v.instructions.length <= SKILL_TEXT_MAX
  }
  if (!body.skills.every(complete)) return json({ error: 'Every skill needs a name and instructions.' }, 400)
  return json({ ok: true, skills: await saveSkills(body.skills) })
}
