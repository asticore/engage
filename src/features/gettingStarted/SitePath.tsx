'use client'

import { useState, type ReactNode } from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { HomeTask } from '@/features/taskboard/homeTasks'
import type { UiStringKey } from '@/features/uiStrings/keys'

import type { PathStage } from './items'
import type { Stage } from './path'
import './sitePath.css'

const NAMES: Record<PathStage, UiStringKey> = {
  launch: 'home.path.launch',
  found: 'home.path.found',
  sell: 'home.path.sell',
  run: 'home.path.run',
  grow: 'home.path.grow',
}

type Props = {
  stages: Stage[]
  busy: number | null
  onDone: (cardId: number) => void
  onReopen: (cardId: number) => void
  assignee: (task: HomeTask) => ReactNode
}

/** The site path: stages in order, one step open at a time, later stages locked until the ones before are finished. */
export function SitePath({ stages, busy, onDone, onReopen, assignee }: Props) {
  const t = useAdminT()
  const [picked, setPicked] = useState<number | null>(null)
  const current = stages.find((stage) => !stage.finished)
  const openId = picked ?? current?.steps.find((step) => !step.done)?.id ?? null

  return (
    <div className="eg-path">
      <h3 className="eg-path__title">{t('home.path.title')}</h3>
      <ol className="eg-path__stages">
        {stages.map((stage) => (
          <li className="eg-path__stage" data-state={stage.finished ? 'done' : stage.locked ? 'locked' : 'open'} key={stage.key}>
            <div className="eg-path__head">
              <span aria-hidden="true" className="eg-path__marker">{stage.finished ? '✓' : stage.number}</span>
              <h4 className="eg-path__name">{t(NAMES[stage.key])}</h4>
              <span className="eg-path__count">
                {stage.finished ? t('home.path.done') : stage.locked ? t('home.path.locked') : t('home.path.progress', { done: stage.done, total: stage.steps.length })}
              </span>
            </div>
            {stage === current || stage.finished ? (
              <ul className="eg-path__steps">
                {stage.steps.map((step) => (
                  <li className="eg-path__step" data-done={step.done || undefined} key={step.id}>
                    <button aria-expanded={openId === step.id} className="eg-path__toggle" onClick={() => setPicked(openId === step.id ? -1 : step.id)} type="button">
                      <span aria-hidden="true">{step.done ? '✓' : '○'}</span> {step.title}
                    </button>
                    {openId === step.id ? (
                      <div className="eg-path__body">
                        <p>{step.description}</p>
                        <div className="eg-path__actions">
                          {step.href ? <AdminLink aria-label={`${t('home.nextStepStart')}: ${step.title}`} className="btn btn--primary" path={step.href}>{t('home.nextStepStart')}</AdminLink> : null}
                          <button className="btn" disabled={busy === step.id} onClick={() => (step.done ? onReopen(step.id) : onDone(step.id))} type="button">
                            {step.done ? t('home.path.reopen') : t('home.path.markDone')}
                          </button>
                          {step.done ? null : assignee(step)}
                        </div>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  )
}
