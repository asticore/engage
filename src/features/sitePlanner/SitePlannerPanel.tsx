'use client'

import React, { useEffect, useState } from 'react'

import { adminCollectionPath } from '@/admin/adminPaths'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { appConfirm } from '@/admin/components/AppDialog'
import { startSpark } from '@/components/site/SparkLoader'

import './site-planner.css'

import { BaseInterview, ConnectionsStep, SiteOverview, Wireframe } from './PlanOverview'
import { BASE_QUESTIONS, answersFromInterview, dedupeQuestions } from './overview'
import { PAGE_STATUSES, addPage, movePage, nextToFill, progress, removePage, reorderPage, shiftPage, treeOrder, updatePage, updateSettings, type Plan } from './plan'

type Summary = { id: number; name: string; updatedAt: string; pages: number }
type Saved = { id: number; name: string; idea: string; answers: string; plan: Plan }


async function call(method: 'GET' | 'POST', query: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const res = await fetch(`/api/admin-site-planner${query}`, { method, cache: 'no-store', ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) })
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as Record<string, unknown> }
}

/** Plan a whole site: idea, questions, page tree with briefs, draft pages, status per page. */
export function SitePlannerPanel(): React.ReactElement {
  const [plans, setPlans] = useState<Summary[]>([])
  const [aiReady, setAiReady] = useState(true)
  const [current, setCurrent] = useState<Saved | null>(null)
  const [questions, setQuestions] = useState<string[]>([])
  const [answerList, setAnswerList] = useState<string[]>([])
  const [baseAnswers, setBaseAnswers] = useState<Record<string, string>>({})
  const [wirePage, setWirePage] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [busy, setBusy] = useState('')
  const [templates, setTemplates] = useState<Array<{ id: number; name: string }>>([])
  const [dragId, setDragId] = useState<string | null>(null)
  const adminHref = useAdminHref()
  const t = useAdminT()
  const statusLabel = (s: string) => t(`planner.status.${s}` as 'planner.status.idea')
  const [message, setMessage] = useState('')

  const load = async () => {
    const { ok, data } = await call('GET', '')
    if (ok) {
      setPlans(data.plans as Summary[])
      setAiReady(data.aiReady === true)
    } else setMessage(String(data.error ?? t('planner.loadFailed')))
  }
  useEffect(() => { void load() }, [])
  useEffect(() => {
    void call('GET', '?templates=1').then(({ ok, data }) => { if (ok) setTemplates(data.templates as Array<{ id: number; name: string }>) })
  }, [])

  const open = async (id: number) => {
    const { ok, data } = await call('GET', `?id=${id}`)
    if (ok) { setCurrent(data.plan as Saved); setQuestions([]); setAnswerList([]); setMessage('') }
  }
  const startNew = () => { setCurrent({ id: 0, name: t('planner.defaultName'), idea: '', answers: '', plan: { pages: [] } }); setQuestions([]); setAnswerList([]); setBaseAnswers({}); setWirePage(null); setMessage('') }
  const patch = (p: Partial<Saved>) => setCurrent((c) => (c ? { ...c, ...p } : c))
  const setPlan = (plan: Plan) => patch({ plan })

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setMessage('')
    try { await fn() } catch { setMessage(t('planner.error')) } finally { setBusy('') }
  }
  const baseLabels = () => Object.fromEntries(BASE_QUESTIONS.map((id) => [id, t(`planner.q.${id}` as 'planner.q.business')]))
  const answersText = () => answersFromInterview(baseAnswers, baseLabels(), questions.map((q, i) => ({ question: q, answer: answerList[i] ?? '' }))) || current?.answers || ''

  const askQuestions = () => run('questions', async () => {
    const { ok, data } = await call('POST', '', { action: 'questions', idea: current?.idea, brandVoice: current?.plan.brandVoice })
    if (ok) { setQuestions(dedupeQuestions(data.questions as string[], Object.values(baseLabels()))); setAnswerList([]) } else setMessage(String(data.error))
  })
  const generate = () => run('generate', async () => {
    const answers = answersText()
    const { ok, data } = await call('POST', '', { action: 'generate', idea: current?.idea, answers, brandVoice: current?.plan.brandVoice })
    if (ok) { patch({ plan: updateSettings(data.plan as Plan, { brandVoice: current?.plan.brandVoice, templateId: current?.plan.templateId, goal: current?.plan.goal, audience: current?.plan.audience, themeId: current?.plan.themeId, connections: current?.plan.connections }), answers }); setMessage(t('planner.planMade')) } else setMessage(String(data.error))
  })
  const suggest = () => run('suggest', async () => {
    const { ok, data } = await call('POST', '', { action: 'suggest', idea: current?.idea, plan: current?.plan, brandVoice: current?.plan.brandVoice })
    if (ok) { setPlan(data.plan as Plan); setMessage(t('planner.suggested', { count: String(data.added) })) } else setMessage(String(data.error))
  })
  const suggestSections = (pageId: string) => run(`sections-${pageId}`, async () => {
    if (!current) return
    const { ok, data } = await call('POST', '', { action: 'sections', idea: current.idea, plan: current.plan, pageId, brandVoice: current.plan.brandVoice })
    if (ok) { setPlan(updatePage(current.plan, pageId, { sections: data.sections as string[] })); setMessage(t('planner.sectionsSuggested')) } else setMessage(String(data.error))
  })
  const save = () => run('save', async () => {
    if (!current) return
    const { ok, data } = await call('POST', '', { action: 'save', id: current.id || undefined, name: current.name, idea: current.idea, answers: current.answers, plan: current.plan })
    if (ok) { patch({ id: Number(data.id) }); setMessage(t('planner.saved')); await load() } else setMessage(String(data.error))
  })
  const createPages = () => run('create', async () => {
    if (!current) return
    const id = current.id || undefined
    const saved = await call('POST', '', { action: 'save', id, name: current.name, idea: current.idea, answers: current.answers, plan: current.plan })
    const planId = Number(saved.data.id)
    const { ok, data } = await call('POST', '', { action: 'create-pages', id: planId })
    if (ok) {
      patch({ id: planId, plan: data.plan as Plan })
      const failed = data.failed as string[]
      setMessage(failed.length ? t('planner.createdFailed', { count: String(data.created), list: failed.join(', ') }) : t('planner.created', { count: String(data.created) }))
      await load()
    } else setMessage(String(data.error))
  })
  const applyTheme = () => run('theme', async () => {
    if (!current) return
    const saved = await call('POST', '', { action: 'save', id: current.id || undefined, name: current.name, idea: current.idea, answers: current.answers, plan: current.plan })
    const planId = Number(saved.data.id)
    const { ok, data } = await call('POST', '', { action: 'apply-theme', id: planId })
    if (ok) { patch({ id: planId }); setMessage(t('planner.theme.applied')) } else setMessage(String(data.error))
  })
  const remove = async (id: number) => {
    if (!(await appConfirm(t('planner.confirmDelete'), { danger: true }))) return
    await call('POST', '', { action: 'delete', id }); setCurrent(null); await load()
  }

  if (!current) {
    return (
      <div className="sp-root">
        {message && <p role="status" className="sp-status">{message}</p>}
        <button type="button" className="sp-btn sp-btn--primary" onClick={startNew}>{t('planner.new')}</button>
        {plans.length > 0 && (
          <ul className="sp-list">
            {plans.map((p) => (
              <li key={p.id}>
                <button type="button" className="sp-link" onClick={() => open(p.id)}>{p.name}</button> <span className="sp-muted">{t('planner.pageCount', { count: String(p.pages) })}</span>
                {' '}<button type="button" className="sp-btn sp-btn--small sp-btn--danger" onClick={() => remove(p.id)}>{t('planner.delete')}</button>
              </li>
            ))}
          </ul>
        )}
        {plans.length === 0 && <p className="sp-muted">{t('planner.noPlans')}</p>}
      </div>
    )
  }

  const order = treeOrder(current.plan)
  const stats = progress(current.plan)
  const next = nextToFill(current.plan)
  return (
    <div className="sp-root">
      <p><button type="button" className="sp-btn sp-btn--small" onClick={() => { setCurrent(null); void load() }}>{t('planner.back')}</button></p>
      {!aiReady && <p role="alert" className="sp-alert">{t('planner.noKey')}</p>}
      <section className="sp-card">
        <label className="sp-field">{t('planner.planName')} <input type="text" value={current.name} onChange={(e) => patch({ name: e.target.value })} /></label>
        <label className="sp-field">{t('planner.describe')}<textarea rows={4} value={current.idea} onChange={(e) => patch({ idea: e.target.value })} placeholder={t('planner.describePlaceholder')} /></label>
        <ConnectionsStep plan={current.plan} setPlan={setPlan} aiReady={aiReady} />
        <BaseInterview answers={baseAnswers} setAnswers={setBaseAnswers} />
        <div className="sp-actions">
          <button type="button" className="sp-btn" onClick={askQuestions} disabled={!aiReady || busy !== '' || current.idea.trim().length < 10}>{busy === 'questions' ? t('planner.thinking') : t('planner.askQuestions')}</button>
          <button type="button" className="sp-btn sp-btn--primary" onClick={generate} disabled={!aiReady || busy !== '' || current.idea.trim().length < 10}>{busy === 'generate' ? t('planner.planning') : t('planner.makePlan')}</button>
        </div>
        {questions.map((q, i) => (
          <label key={q} className="sp-field">{q}<input type="text" value={answerList[i] ?? ''} onChange={(e) => setAnswerList((a) => { const n = [...a]; n[i] = e.target.value; return n })} /></label>
        ))}
        {message && <p role="status" className="sp-status">{message}</p>}
      </section>

      <section className="sp-card">
        <h2 className="sp-heading">{t('planner.brandHeading')}</h2>
        <label className="sp-field">{t('planner.brandVoice')}<textarea rows={2} maxLength={500} value={current.plan.brandVoice ?? ''} onChange={(e) => setPlan(updateSettings(current.plan, { brandVoice: e.target.value }))} placeholder={t('planner.brandVoicePlaceholder')} /></label>
        <label className="sp-field">{t('planner.template')} <select value={current.plan.templateId ?? ''} onChange={(e) => setPlan(updateSettings(current.plan, { templateId: e.target.value ? Number(e.target.value) : null }))}><option value="">{t('planner.blankPage')}</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      </section>

      <section className="sp-card">
        <SiteOverview plan={current.plan} setPlan={setPlan} onOpenWireframe={setWirePage} onApplyTheme={applyTheme} />
      </section>
      {wirePage && (
        <section className="sp-card">
          <Wireframe plan={current.plan} setPlan={setPlan} pageId={wirePage} onClose={() => setWirePage(null)} />
        </section>
      )}

      <h2 className="sp-heading">{t('planner.pagesHeading', { count: String(stats.total) })}</h2>
      <p className="sp-muted">{t('planner.progress', { idea: String(stats.idea), briefed: String(stats.briefed), drafted: String(stats.drafted), done: String(stats.done) })}{next ? ` ${t('planner.nextToFill', { title: next.title })}` : ''}</p>
      {order.map((p) => (
        <fieldset
          key={p.id}
          className={`sp-card sp-card--page${dragId === p.id ? ' is-dragging' : ''}`}
          draggable
          onDragStart={() => setDragId(p.id)}
          onDragEnd={() => setDragId(null)}
          onDragOver={(e) => { if (dragId && dragId !== p.id) e.preventDefault() }}
          onDrop={(e) => {
            e.preventDefault()
            if (!dragId) return
            const box = e.currentTarget.getBoundingClientRect()
            setPlan(reorderPage(current.plan, dragId, p.id, e.clientY < box.top + box.height / 2 ? 'before' : 'after'))
            setDragId(null)
          }}
          style={{ marginLeft: p.depth * 24 }}
        >
          <legend>{p.title} <code>{p.path}</code></legend>
          <p className="sp-muted" style={{ margin: '0 0 12px 0' }}>
            {t('planner.dragOrMove')}{' '}
            <button type="button" className="sp-btn sp-btn--small" aria-label={t('planner.moveUpLabel', { title: p.title })} onClick={() => setPlan(shiftPage(current.plan, p.id, -1))}>{t('planner.moveUp')}</button>{' '}
            <button type="button" className="sp-btn sp-btn--small" aria-label={t('planner.moveDownLabel', { title: p.title })} onClick={() => setPlan(shiftPage(current.plan, p.id, 1))}>{t('planner.moveDown')}</button>
          </p>
          <div className="sp-row">
            <label className="sp-field">{t('planner.title')} <input type="text" value={p.title} onChange={(e) => setPlan(updatePage(current.plan, p.id, { title: e.target.value }))} /></label>
            <label className="sp-field">{t('planner.status')} <select value={p.status} onChange={(e) => setPlan(updatePage(current.plan, p.id, { status: e.target.value as (typeof PAGE_STATUSES)[number] }))}>{PAGE_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select></label>
            <label className="sp-field">{t('planner.under')} <select value={p.parentId ?? ''} onChange={(e) => setPlan(movePage(current.plan, p.id, e.target.value || null))}><option value="">{t('planner.topLevel')}</option>{current.plan.pages.filter((o) => o.id !== p.id).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
          </div>
          <label className="sp-field">{t('planner.brief')}<textarea rows={2} value={p.brief} onChange={(e) => setPlan(updatePage(current.plan, p.id, { brief: e.target.value }))} /></label>
          <label className="sp-field">{t('planner.sections')}<textarea rows={3} value={p.sections.join('\n')} onChange={(e) => setPlan(updatePage(current.plan, p.id, { sections: e.target.value.split('\n') }))} /></label>
          <div className="sp-actions">
            <button type="button" className="sp-btn sp-btn--small" onClick={() => suggestSections(p.id)} disabled={!aiReady || busy !== ''}>{busy === `sections-${p.id}` ? t('planner.thinking') : t('planner.suggestSections')}</button>
            {p.pageId ? <a className="sp-btn sp-btn--small" href={`${adminCollectionPath('pages')}/${p.pageId}`}>{t('planner.openPage')}</a> : null}
            {p.pageId && current.id ? <a className="sp-btn sp-btn--small" href={`${adminHref(`/visual-editor/collection/pages/${p.pageId}`)}?aiPlan=${current.id}&aiPage=${p.id}`}>{t('planner.fillWithAi')}</a> : null}
            <button type="button" className="sp-btn sp-btn--small sp-btn--danger" onClick={() => setPlan(removePage(current.plan, p.id))}>{t('planner.remove')}</button>
          </div>
        </fieldset>
      ))}
      <div className="sp-card sp-row">
        <label className="sp-field">{t('planner.addPage')} <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} /></label>
        <button type="button" className="sp-btn" onClick={() => { setPlan(addPage(current.plan, newTitle, null)); setNewTitle('') }} disabled={!newTitle.trim()}>{t('planner.add')}</button>
        <button type="button" className="sp-btn" onClick={suggest} disabled={!aiReady || busy !== '' || stats.total === 0}>{busy === 'suggest' ? t('planner.thinking') : t('planner.suggestMore')}</button>
      </div>
      <PlanDiagram plan={current.plan} />
      <div className="sp-actions">
        <button type="button" className="sp-btn sp-btn--primary" onClick={save} disabled={busy !== ''}>{busy === 'save' ? t('planner.saving') : t('planner.savePlan')}</button>
        <button type="button" className="sp-btn" onClick={createPages} disabled={busy !== '' || stats.total === 0}>{busy === 'create' ? t('planner.creating') : t('planner.createDraft')}</button>
      </div>
    </div>
  )
}


const STATUS_TONE: Record<string, string | undefined> = { idea: undefined, briefed: 'info', drafted: 'warning', done: 'success' }

/** The plan as a Spark tree diagram: a real nested list that Spark lays out, folds and connects (no JS: still a readable list). The tone shows the status. */
function PlanDiagram({ plan }: { plan: Plan }): React.ReactElement | null {
  const t = useAdminT()
  useEffect(() => {
    startSpark()
  }, [])
  if (plan.pages.length === 0) return null
  const statusLabel = (s: string) => t(`planner.status.${s}` as 'planner.status.idea')
  const branch = (parentId: string | null): React.ReactElement[] =>
    plan.pages
      .filter((p) => p.parentId === parentId)
      .map((p) => {
        const kids = plan.pages.some((x) => x.parentId === p.id)
        return (
          <li key={p.id} data-spark-tone={STATUS_TONE[p.status]} title={`${p.title}: ${statusLabel(p.status)}`}>
            <span>{`${p.title} (${statusLabel(p.status)})`}</span>
            {kids ? <ul>{branch(p.id)}</ul> : null}
          </li>
        )
      })
  // Remount when the plan changes so Spark draws the new tree.
  const signature = plan.pages.map((p) => `${p.id}:${p.parentId ?? ''}:${p.title}:${p.status}`).join('|')
  return (
    <section className="sp-card" aria-labelledby="planner-diagram-heading">
      <h2 id="planner-diagram-heading" className="sp-heading">{t('planner.diagram')}</h2>
      <div className="sp-diagram">
        <ul key={signature} className="spark-diagram-tree" data-spark-title={t('planner.diagramLabel', { count: String(plan.pages.length) })} data-spark-collapsible="false">
          {branch(null)}
        </ul>
      </div>
    </section>
  )
}
