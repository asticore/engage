import { COLLECTION_LABELS, type RoleChoice, type WorkflowDraft } from './workflowForm'

const list = (items: string[]): string => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`)

/**
 * One plain sentence for a flow: what starts it, then who is asked at each step. Shown at the top of each flow
 * so it can be read without opening the form. Pure.
 */
export function flowSentence(draft: WorkflowDraft, roles: RoleChoice[], people: Array<{ id: number; name: string }> = []): string {
  const roleName = (slug: string) => roles.find((r) => r.slug === slug)?.name ?? slug
  const personName = (id: number) => people.find((p) => p.id === id)?.name ?? `person ${id}`
  const noun = COLLECTION_LABELS[draft.collection].toLowerCase()
  const who = draft.submitterRoles.length > 0 ? `someone with the role ${list(draft.submitterRoles.map(roleName))}` : 'anyone who can edit'
  const steps = draft.steps.map((step, index) => {
    const named = step.approverUsers.map(personName)
    const approvers = named.length > 0 ? list(named) + (step.alsoRoles && step.approverRoles.length > 0 ? ` or ${list(step.approverRoles.map(roleName))}` : '') : step.approverRoles.length > 0 ? list(step.approverRoles.map(roleName)) : 'an admin'
    const count = step.approvalsNeeded > 1 ? `${step.approvalsNeeded} approvals from ` : 'approval from '
    return `${step.name.trim() || `Step ${index + 1}`} needs ${count}${approvers}`
  })
  const routing: string[] = []
  const authors = Object.keys(draft.authorRoutes).length
  const sections = Object.keys(draft.sectionRoutes).length
  if (authors > 0) routing.push(`${authors} ${authors === 1 ? 'author has' : 'authors have'} their own approvers`)
  if (sections > 0) routing.push(`${sections} ${sections === 1 ? 'section has' : 'sections have'} its own approvers`)
  const start = `When ${who} sends ${noun} for review`
  const body = steps.length > 0 ? `: ${steps.join(', then ')}.` : ' (add a step to say who approves).'
  return `${start}${body}${routing.length > 0 ? ` ${routing.join('; ')}.` : ''}`
}
