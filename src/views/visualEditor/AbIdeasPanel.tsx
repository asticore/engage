'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'

import { goalChoices, resultIdeas, suggestTests, type AbIdea, type PastTest } from '@/features/abTesting/suggestions'
import type { SectionNode } from '@/lib/sectionTree'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

type Test = { id: number; name: string; status: string; scope?: string; outcome?: PastTest['outcome']; variants: Array<{ key: string; label: string; weight?: number; isControl: boolean; templateId: number | null; pageId?: number | null }> }

/**
 * "A/B tests" under the Checks list: ideas for this page, a form to turn one into a draft section test (the section is
 * copied into a template that becomes variant B), and the page's tests with Edit variant, Start, Stop and Results.
 * Editing a variant opens its template in this same editor.
 */
const WHOLE_PAGE_IDEA: AbIdea = { id: 'whole-page', kind: 'layout', sectionId: 'page', sectionIndex: 0, title: 'Whole page', reason: '', impact: '' }

/**
 * Shown while editing a variant (a section template or a copied page): says which test it belongs to and links back to the original page.
 */
export const AbVariantNotice: React.FC<{ templateId?: number; variantPageId?: number }> = ({ templateId, variantPageId }) => {
  const tr = useAdminT()
  const [info, setInfo] = useState<{ testName: string; label: string; pageId: number | null } | null>(null)
  useEffect(() => {
    const q = templateId ? `templateId=${templateId}` : `variantPageId=${variantPageId}`
    void fetch(`/api/admin-ab-quick?${q}`, { credentials: 'include' })
      .then((r): Promise<{ variantOf?: { testName: string; label: string; pageId: number | null } | null }> => (r.ok ? r.json() : Promise.resolve({})))
      .then((j) => setInfo(j.variantOf ?? null))
      .catch((): void => undefined)
  }, [templateId, variantPageId])
  if (!info?.pageId) return null
  const back = window.location.pathname.replace(/\/visual-editor\/collection\/[^/]+\/[^/]+/, `/visual-editor/collection/pages/${info.pageId}`)
  return (
    <p className="ve-checks__none">
      {tr('ve.x.abIdeasPanel.variantNotice', { label: info.label, testName: info.testName })} <a href={back}>{tr('ve.x.abIdeasPanel.backToOriginal')}</a>
    </p>
  )
}

export const AbIdeasPanel: React.FC<{ tree: SectionNode[]; pageId: number }> = ({ tree, pageId }) => {
  const tr = useAdminT()
  const ideas = useMemo(() => suggestTests(tree), [tree])
  const [tests, setTests] = useState<Test[]>([])
  const fromResults = useMemo(() => resultIdeas(tests.map((t) => ({ name: t.name, status: t.status, outcome: t.outcome ?? null }))), [tests])
  const [error, setError] = useState('')
  const [open, setOpen] = useState<AbIdea | null>(null)
  const [name, setName] = useState('')
  const choices = useMemo(() => goalChoices(tree), [tree])
  const [goalType, setGoalType] = useState<'page-visited' | 'element-clicked'>('element-clicked')
  const [goalValue, setGoalValue] = useState('')
  const [picked, setPicked] = useState('')
  const [weightB, setWeightB] = useState(50)
  const [busy, setBusy] = useState(false)
  const [off, setOff] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin-ab-quick?pageId=${pageId}`, { credentials: 'include' })
    const body = (await res.json().catch(() => ({}))) as { tests?: Test[]; error?: string }
    if (res.status === 409 || res.status === 403 || res.status === 401) return setOff(true)
    if (res.ok) setTests(body.tests ?? [])
  }, [pageId])
  useEffect(() => {
    void load()
  }, [load])

  const post = async (payload: Record<string, unknown>): Promise<boolean> => {
    setBusy(true)
    setError('')
    const res = await fetch('/api/admin-ab-quick', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    setBusy(false)
    if (!res.ok) {
      setError(body.error ?? tr('store.quote.failed'))
      return false
    }
    await load()
    return true
  }

  if (off) return null
  const editHref = (templateId: number) => window.location.pathname.replace(/\/visual-editor\/collection\/[^/]+\/[^/]+/, `/visual-editor/collection/page-templates/${templateId}`)
  const editPageHref = (id: number) => window.location.pathname.replace(/\/visual-editor\/collection\/[^/]+\/[^/]+/, `/visual-editor/collection/pages/${id}`)
  const resultsHref = (id: number) => window.location.pathname.replace(/\/visual-editor\/.*$/, `/collections/ab-tests/${id}`)

  return (
    <details className="ve-checks">
      <summary className="ve-checks__summary">
        {tr('ve.x.abIdeasPanel.title')}
        <span className="ve-checks__badge">{tests.length}</span>
      </summary>
      {error ? <p role="alert" className="ve-checks__none">{error}</p> : null}
      {tests.length > 0 ? (
        <ul className="ve-checks__list">
          {tests.map((t) => {
            const variants = t.variants.filter((v) => !v.isControl)
            const share = Math.round(variants.reduce((sum, v) => sum + (v.weight || 0), 0))
            return (
              <li key={t.id} className="ve-checks__item">
                <strong>{t.name}</strong> <span>({t.status}{t.scope === 'page' ? tr('ve.x.abIdeasPanel.wholePageSuffix') : ''})</span>{' '}
                {variants.map((v) => {
                  const href = t.scope === 'page' ? (v.pageId ? editPageHref(v.pageId) : '') : v.templateId ? editHref(v.templateId) : ''
                  return href ? <span key={v.key}><a href={href}>{tr('edit.editTitle', { label: v.label })}</a>{' '}</span> : null
                })}
                {t.status !== 'running' ? <button type="button" className="ve-btn" disabled={busy} onClick={() => void post({ action: 'start', testId: t.id })}>{tr('ve.x.abIdeasPanel.start')}</button> : <button type="button" className="ve-btn" disabled={busy} onClick={() => void post({ action: 'stop', testId: t.id })}>{tr('ve.x.abIdeasPanel.stop')}</button>}{' '}
                {t.status !== 'running' && t.variants.length < 4 ? <button type="button" className="ve-btn" disabled={busy} onClick={() => void post({ action: 'addVariant', testId: t.id })}>{tr('ve.x.abIdeasPanel.addVariant')}</button> : null}{' '}
                <a href={resultsHref(t.id)}>{tr('ve.fp.open')}</a>
                {t.outcome ? <div>{t.outcome.winner ? tr(t.outcome.visitors === 1 ? 've.x.abIdeasPanel.winnerOne' : 've.x.abIdeasPanel.winnerMany', { n: t.outcome.visitors, winner: t.outcome.winner }) : t.outcome.leader ? tr(t.outcome.visitors === 1 ? 've.x.abIdeasPanel.leaderOne' : 've.x.abIdeasPanel.leaderMany', { n: t.outcome.visitors, leader: t.outcome.leader }) : tr(t.outcome.visitors === 1 ? 've.x.abIdeasPanel.visitorsOne' : 've.x.abIdeasPanel.visitorsMany', { n: t.outcome.visitors })}</div> : null}
                {variants.length > 0 && t.status !== 'running' ? (
                  <label className="ve-checks__none" style={{ display: 'block' }}>
                    {tr('ve.x.abIdeasPanel.variantsShare', { share: share || 50 })}
                    <input type="range" min={5} max={95} step={5} defaultValue={share || 50} disabled={busy} onMouseUp={(e) => void post({ action: 'split', testId: t.id, weightB: Number((e.target as HTMLInputElement).value) })} onTouchEnd={(e) => void post({ action: 'split', testId: t.id, weightB: Number((e.target as HTMLInputElement).value) })} onKeyUp={(e) => void post({ action: 'split', testId: t.id, weightB: Number((e.target as HTMLInputElement).value) })} />
                  </label>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      <p className="ve-checks__none">{tr('ve.x.abIdeasPanel.ideasHeading')}</p>
      {ideas.length === 0 ? <p className="ve-checks__none">{tr('ve.x.abIdeasPanel.noIdeas')}</p> : (
        <ul className="ve-checks__list">
          {ideas.map((idea) => (
            <li key={idea.id} className="ve-checks__item">
              <strong>{idea.title}</strong>
              <div>{idea.reason}</div>
              <div><em>{idea.impact}</em></div>
              <button type="button" className="ve-btn" onClick={() => { setOpen(idea); setName(idea.title.replace(/[“”]/g, '"').slice(0, 100)); setGoalValue(''); setPicked(''); setWeightB(50) }}>{tr('ve.x.abIdeasPanel.createTest')}</button>
            </li>
          ))}
        </ul>
      )}
      {fromResults.length > 0 ? (
        <>
          <p className="ve-checks__none">{tr('ve.x.abIdeasPanel.fromResults')}</p>
          <ul className="ve-checks__list">
            {fromResults.map((idea) => (
              <li key={idea.id} className="ve-checks__item">
                <strong>{idea.title}</strong>
                <div>{idea.reason}</div>
                <div><em>{idea.impact}</em></div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="ve-checks__none">
        <button type="button" className="ve-btn" onClick={() => { setOpen(WHOLE_PAGE_IDEA); setName('Whole page test'); setGoalValue(''); setPicked(''); setWeightB(50) }}>{tr('ve.x.abIdeasPanel.testWholePage')}</button>
      </p>
      {open ? (
        <form
          className="ve-checks__item"
          onSubmit={(e) => {
            e.preventDefault()
            const chosen = choices.find((c) => c.id === picked)
            void post({ action: 'create', pageId, blockId: open.sectionId, ...(open.id === 'whole-page' ? { scope: 'page' } : {}), name, weightB, goal: chosen ? chosen.goal : goalType === 'page-visited' ? { type: goalType, path: goalValue } : { type: goalType, selector: goalValue } }).then((ok) => { if (ok) setOpen(null) })
          }}
        >
          <label>{tr('ve.form.name')} <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></label>
          {choices.length > 0 ? (
            <label>{tr('ve.x.abIdeasPanel.pickWin')}
              <select value={picked} onChange={(e) => setPicked(e.target.value)}>
                <option value="">{tr('ve.x.abIdeasPanel.typeOwn')}</option>
                {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          ) : null}
          {picked ? null : <label>{tr('ve.x.abIdeasPanel.goalLabel')}
            <select value={goalType} onChange={(e) => setGoalType(e.target.value as typeof goalType)}>
              <option value="element-clicked">{tr('ve.x.abIdeasPanel.goalClick')}</option>
              <option value="page-visited">{tr('ve.x.abIdeasPanel.goalVisit')}</option>
            </select>
          </label>}
          {picked ? null : <label>{goalType === 'page-visited' ? tr('ve.x.abIdeasPanel.pathPlaceholder') : tr('ve.x.abIdeasPanel.selectorPlaceholder')}
            <input value={goalValue} onChange={(e) => setGoalValue(e.target.value)} />
          </label>}
          <label>{tr('ve.x.abIdeasPanel.weightLabel', { weight: weightB, original: 100 - weightB })}
            <input type="range" min={5} max={95} step={5} value={weightB} onChange={(e) => setWeightB(Number(e.target.value))} />
          </label>
          {open.sectionId ? null : <p role="alert">{tr('ve.x.abIdeasPanel.savePageFirst')}</p>}
          <p>{open.id === 'whole-page' ? tr('ve.x.abIdeasPanel.draftWholePage') : tr('ve.x.abIdeasPanel.draftSection')}</p>
          <button type="submit" className="ve-btn" disabled={busy || !open.sectionId}>{tr('ve.x.abIdeasPanel.createDraft')}</button>{' '}
          <button type="button" className="ve-btn" onClick={() => setOpen(null)}>{tr('common.cancel')}</button>
        </form>
      ) : null}
    </details>
  )
}
