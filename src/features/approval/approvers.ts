import { reviewerUsers } from './notify'
import type { ApprovalCollection, ApprovalSettings } from './settings'
import { clampStep, namedApprovers, type ApprovalWorkflow } from './workflows'

type EngineLike = Parameters<typeof reviewerUsers>[0]
type Approver = { id: number; name: string; email: string }

/**
 * The people who may approve a document at one step: the step's named people or roles under an active flow, otherwise
 * everyone with review rights. Admins always count. The requester is included only when they may approve their own work.
 * Used for the "who should approve" picker and for giving out approval tasks, so both follow the same rule.
 */
export async function approversFor(args: {
  engine: EngineLike
  settings: ApprovalSettings
  collection: ApprovalCollection
  workflow: ApprovalWorkflow | null
  step: number
  requesterId: number | null
  section?: string | null
}): Promise<Approver[]> {
  const { engine, settings, collection, workflow, requesterId } = args
  const admins = await reviewerUsers(engine, collection, null, [])
  const adminIds = new Set(admins.map((p) => p.id))
  let people: Approver[]
  if (!workflow) {
    people = await reviewerUsers(engine, collection, null)
  } else {
    const step = workflow.steps[clampStep(args.step, workflow.steps.length)]
    const named = namedApprovers(workflow, step, requesterId, args.section ?? null)
    if (named.length === 0) {
      people = await reviewerUsers(engine, collection, null, step.approverRoles)
    } else {
      const byRole = step.alsoRoles ? await reviewerUsers(engine, collection, null, step.approverRoles) : admins
      const roleIds = new Set(byRole.map((p) => p.id))
      people = (await reviewerUsers(engine, collection, null)).filter((p) => named.includes(p.id) || roleIds.has(p.id))
    }
  }
  return people.filter((p) => p.id !== requesterId || settings.allowSelfApproval || (settings.adminsMaySelfApprove && adminIds.has(p.id)))
}

/** The people asked first: the flow's own approvers when it names any, leaving out admins who can only step in. */
export function primaryApprovers(people: readonly Approver[], workflow: ApprovalWorkflow | null, step: number, requesterId: number | null, section: string | null = null): Approver[] {
  if (!workflow) return people.length > 1 ? people.filter((p) => p.id !== requesterId) : [...people]
  const named = namedApprovers(workflow, workflow.steps[clampStep(step, workflow.steps.length)], requesterId, section)
  const chosen = people.filter((p) => named.includes(p.id))
  if (chosen.length > 0) return chosen
  return people.length > 1 ? people.filter((p) => p.id !== requesterId) : [...people]
}
