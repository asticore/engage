import { loadApprovalSettings } from '@/features/approval/settings'
import { loadSectionChoices } from '@/features/approval/sections'
import { approverCandidates, type WorkflowRecord } from '@/features/approval/workflowForm'

type Context = { engine: unknown; user?: unknown }

/** Everything the Approval flows screen needs, read for an admin: the flows, the roles, who can be named as an approver, the sections and the master switch. */
export async function loadApprovalFlowData(context: Context) {
  const engine = context.engine as {
    find: (args: Record<string, unknown>) => Promise<{ docs?: unknown[]; hasNextPage?: boolean }>
  }
  const rolesResult = await engine.find({ collection: 'roles', limit: 9999, user: context.user })
  type RoleRecord = Record<string, unknown> & { id: number; name: string; slug: string }
  const roles = (rolesResult.docs || []) as RoleRecord[]

  const workflows = await engine
    .find({ collection: 'approval-workflows', limit: 200, depth: 0, sort: 'name', overrideAccess: true })
    .then((result) => (result.docs || []) as unknown as WorkflowRecord[])
    .catch((): WorkflowRecord[] => [])

  // People who can be named as approvers: staff roles and custom-role holders, not plain customers. Read in pages so a big user list is not cut at 500.
  const people: Array<{ id: number; name: string }> = []
  try {
    for (let page = 1; page <= 10; page++) {
      const result = await engine.find({ collection: 'users', limit: 500, page, depth: 0, sort: 'email', overrideAccess: true })
      people.push(...approverCandidates((result.docs || []) as unknown as Parameters<typeof approverCandidates>[0]))
      if (!result.hasNextPage) break
    }
  } catch {
    // an empty picker is shown
  }
  const sections = await loadSectionChoices(engine as never)
  const approvalEnabled = (await loadApprovalSettings(engine as never)).enabled
  return { roles, workflows, people, sections, approvalEnabled }
}
