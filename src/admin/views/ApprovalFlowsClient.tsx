'use client'

import React from 'react'
import type { WorkflowRecord } from '@/features/approval/workflowForm'
import type { ComingSoonState } from '@/features/saas/availability'
import { QuickApproval } from '@/features/automations/ui/QuickApproval'
import { ApprovalWorkflowsPanel, type Person, type SectionOptions } from './ApprovalWorkflowsPanel'
import './roles-workflows.css'

type RoleRow = { id: number; name: string; slug: string; builtIn?: boolean; permissions?: Record<string, Record<string, boolean | string | undefined>> | null }

type Props = {
  workflows: WorkflowRecord[]
  roles: RoleRow[]
  people: Person[]
  sections: SectionOptions
  canEdit: boolean
  approvalEnabled: boolean
  /** Set by the hosted service: whether the "cover when someone leaves" button shows as Coming soon or is left out. */
  leaverCover: ComingSoonState
}

const STEPS = [
  { title: '1. What starts the flow', text: 'Pick the content (pages, posts, events, courses or products) and who is sending it, such as a role. The flow begins when they send it for review, which is the step before it goes live.' },
  { title: '2. Who is asked', text: 'Add one or more steps. Each step names the roles or the people who approve it and how many approvals it needs. Send the work to a different person for one author or one section.' },
  { title: '3. What happens next', text: 'Each step moves on once it has its approvals. When the last step is approved the content can go live. Anyone asked is told, reminded when late, and can be covered by a stand-in while away.' },
]

/** The Approvals tab of Settings > Automations: the quick first approval, a short explainer, the flows themselves, and the cover-for-leavers button. */
export function ApprovalFlowsClient({ leaverCover, ...panel }: Props) {
  return (
    <div className="rw-flows">
      {panel.canEdit && (!panel.approvalEnabled || !panel.workflows.some((flow) => flow.active)) && <QuickApproval people={panel.people} />}
      <ol className="rw-flow-steps">
        {STEPS.map((step) => (
          <li key={step.title} className="rw-flow-step">
            <strong>{step.title}</strong>
            <span>{step.text}</span>
          </li>
        ))}
      </ol>
      {leaverCover !== 'hidden' && (
        <div className="rw-leaver">
          <span className="rw-tooltip">
            <button type="button" className="eg-roles-btnSecondary" disabled aria-describedby="rw-leaver-tip">
              Cover when someone leaves - coming soon
            </button>
            <span id="rw-leaver-tip" role="tooltip" className="rw-tooltip__text">
              When a person who approves flows leaves, this will pass everything waiting on them, and every flow that names them, to someone else in one step, so nothing gets stuck. Until then, add a stand-in on a flow or change its approvers.
            </span>
          </span>
        </div>
      )}
      <ApprovalWorkflowsPanel {...panel} />
    </div>
  )
}
