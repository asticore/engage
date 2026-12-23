import { NextResponse } from 'next/server'
import { getAdminContext } from '@/admin/auth'
import { handleReviewGet, handleReviewPost } from '@/features/approval/handlers'
import { viewerFromContext } from '@/features/approval/viewer'
import { claimDocumentWrite } from '@/features/approval/claim'
import { isApprovalCollection } from '@/features/approval/settings'
import type { ReviewAction } from '@/features/approval/stateMachine'
import { assertDocAccess, docAccessDenied } from '@/features/roles/docAccess'

export const dynamic = 'force-dynamic'

/**
 * Content approval for one document.
 *
 * GET ?collection=<slug>&id=<docId>: status, approvals, what this user may do, and the history.
 * POST { collection, id, action, note?, alsoPublish? }: one review step. action is one of
 *   submit | approve | request_changes | comment | withdraw | publish.
 *
 * Permission and rule checks live in src/features/approval/handlers.ts.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    const viewer = viewerFromContext(context)
    if (!viewer) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

    const url = new URL(request.url)
    // A reviewer limited to their own documents may not read or review other people's.
    const askedId = Number(url.searchParams.get('id'))
    const askedCollection = url.searchParams.get('collection')
    if (askedCollection && Number.isInteger(askedId) && askedId > 0) {
      const access = await assertDocAccess(context, askedCollection, askedId, 'read')
      if (!access.ok) return docAccessDenied(access)
    }
    const result = await handleReviewGet({
      engine: context.engine as never,
      viewer,
      collection: url.searchParams.get('collection'),
      id: url.searchParams.get('id'),
    })
    return NextResponse.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('admin-review GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    const viewer = viewerFromContext(context)
    if (!viewer) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

    const body: unknown = await request.json().catch((): null => null)
    const target = (body ?? {}) as { collection?: unknown; id?: unknown }
    const targetId = Number(target.id)
    if (typeof target.collection === 'string' && Number.isInteger(targetId) && targetId > 0) {
      const access = await assertDocAccess(context, target.collection, targetId, 'read')
      if (!access.ok) return docAccessDenied(access)
    }
    const { resolveD1Binding } = await import('@/cms/db/connect')
    const { afterReviewChange, syncApprovalTasks } = await import('@/features/automations/reviewSync')
    const result = await handleReviewPost({
      engine: context.engine as never,
      viewer,
      origin: new URL(request.url).origin,
      body,
      claim: claimDocumentWrite,
    })
    // The task list and any automation waiting on this document follow the step. A refused step means the list was out of date, so it is put right.
    const step = (body ?? {}) as { action?: unknown; note?: unknown }
    if (isApprovalCollection(target.collection) && Number.isInteger(targetId) && targetId > 0 && step.action !== 'comment') {
      const d1 = (await resolveD1Binding().catch((): null => null)) as never
      if (d1 && result.status === 200) {
        await afterReviewChange(context.engine as never, d1, target.collection, targetId, {
          action: step.action as ReviewAction,
          status: String(result.body.status ?? ''),
          published: result.body.published === true,
          actorId: viewer.id,
          actorName: viewer.name,
          note: typeof step.note === 'string' ? step.note : null,
        })
      } else if (d1 && (result.status === 404 || result.status === 409)) {
        await syncApprovalTasks(context.engine as never, d1, target.collection, targetId, new Date().toISOString()).catch((): void => undefined)
      }
    }
    return NextResponse.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('admin-review POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}