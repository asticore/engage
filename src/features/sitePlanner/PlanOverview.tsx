'use client'

import React, { useState } from 'react'

import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import { BASE_QUESTIONS, CONNECTIONS, SECTION_CHOICES, THEMES, moveSection, setConnection, swapSection, themeOf, wireframe } from './overview'
import { treeOrder, updateSettings, type Plan } from './plan'
import { appConfirm } from '@/admin/components/AppDialog'

type Props = { plan: Plan; setPlan: (plan: Plan) => void }

/** The first questions every plan asks, with or without an AI key. */
export function BaseInterview({ answers, setAnswers }: { answers: Record<string, string>; setAnswers: (a: Record<string, string>) => void }): React.ReactElement {
  const t = useAdminT()
  return (
    <section aria-labelledby="planner-q-heading">
      <h2 id="planner-q-heading">{t('planner.q.heading')}</h2>
      {BASE_QUESTIONS.map((id) => {
        const label = t(`planner.q.${id}` as 'planner.q.business')
        return <p key={id}><label>{label}<br /><textarea rows={2} cols={70} value={answers[id] ?? ''} onChange={(e) => setAnswers({ ...answers, [id]: e.target.value })} /></label></p>
      })}
    </section>
  )
}

/** Connections, one at a time and skippable. Connect opens the existing screen; the AI key shows as connected from the live key check. */
export function ConnectionsStep({ plan, setPlan, aiReady }: Props & { aiReady: boolean }): React.ReactElement {
  const t = useAdminT()
  const adminHref = useAdminHref()
  return (
    <section aria-labelledby="planner-conn-heading">
      <h2 id="planner-conn-heading">{t('planner.conn.heading')}</h2>
      <p>{t('planner.conn.intro')}</p>
      <ul>
        {CONNECTIONS.map((c) => {
          const state = c.id === 'ai' && aiReady ? 'connected' : plan.connections?.[c.id]
          return (
            <li key={c.id}>
              {t(`planner.conn.${c.id}` as 'planner.conn.ai')}{' '}
              {state ? <strong>{state === 'connected' ? t('planner.conn.connected') : t('planner.conn.skipped')}</strong> : null}{' '}
              {!state && (
                <>
                  <a href={adminHref(c.href)} target="_blank" rel="noreferrer">{t('planner.conn.connect')}</a>{' '}
                  <button type="button" onClick={() => setPlan(setConnection(plan, c.id, 'connected'))}>{t('planner.conn.markConnected')}</button>{' '}
                  <button type="button" onClick={() => setPlan(setConnection(plan, c.id, 'skipped'))}>{t('planner.conn.skip')}</button>
                </>
              )}
              {state && !(c.id === 'ai' && aiReady) && <button type="button" onClick={() => setPlan(setConnection(plan, c.id, null))}>{t('planner.conn.undo')}</button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The whole plan on one screen: goal, audience, style direction and each page's purpose, editable in place. */
export function SiteOverview({ plan, setPlan, onOpenWireframe, onApplyTheme }: Props & { onOpenWireframe: (pageId: string) => void; onApplyTheme: () => void }): React.ReactElement {
  const t = useAdminT()
  const theme = themeOf(plan)
  return (
    <section aria-labelledby="planner-overview-heading">
      <h2 id="planner-overview-heading">{t('planner.overview.heading')}</h2>
      <p><label>{t('planner.overview.goal')}<br /><textarea rows={2} cols={70} maxLength={300} value={plan.goal ?? ''} onChange={(e) => setPlan(updateSettings(plan, { goal: e.target.value }))} /></label></p>
      <p><label>{t('planner.overview.audience')}<br /><textarea rows={2} cols={70} maxLength={300} value={plan.audience ?? ''} onChange={(e) => setPlan(updateSettings(plan, { audience: e.target.value }))} /></label></p>
      <fieldset>
        <legend>{t('planner.theme.heading')}</legend>
        {!theme && <p>{t('planner.theme.none')}</p>}
        {THEMES.map((th) => (
          <label key={th.id} style={{ display: 'inline-block', marginRight: 12 }}>
            <input type="radio" name="planner-theme" checked={plan.themeId === th.id} onChange={() => setPlan(updateSettings(plan, { themeId: th.id }))} />{' '}
            <span aria-hidden style={{ display: 'inline-block', width: 14, height: 14, background: th.bg, border: `3px solid ${th.accent}`, verticalAlign: 'middle' }} />{' '}
            {t(`planner.theme.${th.id}` as 'planner.theme.clean')}
          </label>
        ))}
      {theme && <p><button type="button" onClick={async () => { if (await appConfirm(t('planner.theme.confirmApply'), { danger: true })) onApplyTheme() }}>{t('planner.theme.apply')}</button></p>}
      </fieldset>
      <h3>{t('planner.overview.pages')}</h3>
      <ul>
        {treeOrder(plan).map((p) => (
          <li key={p.id} style={{ marginLeft: p.depth * 24 }}>
            <strong>{p.title}</strong> <code>{p.path}</code>{' '}
            <input type="text" size={60} aria-label={`${p.title}: ${t('planner.brief')}`} placeholder={t('planner.overview.noPurpose')} value={p.brief} onChange={(e) => setPlan({ ...plan, pages: plan.pages.map((x) => (x.id === p.id ? { ...x, brief: e.target.value.slice(0, 1200) } : x)) })} />{' '}
            <button type="button" onClick={() => onOpenWireframe(p.id)}>{t('planner.wire.open')}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A wireframe of one page drawn from its sections, in the plan's style direction. Reorder or swap sections; Create draft pages builds from the plan. */
export function Wireframe({ plan, setPlan, pageId, onClose }: Props & { pageId: string; onClose: () => void }): React.ReactElement | null {
  const t = useAdminT()
  const [choice, setChoice] = useState<string>(SECTION_CHOICES[0])
  const page = plan.pages.find((p) => p.id === pageId)
  if (!page) return null
  const theme = themeOf(plan) ?? THEMES[0]!
  const blocks = wireframe(page)
  return (
    <section aria-labelledby="planner-wire-heading">
      <h2 id="planner-wire-heading">{t('planner.wire.heading')}: {page.title}</h2>
      {blocks.length === 0 && <p>{t('planner.wire.empty')}</p>}
      <div style={{ maxWidth: 520, background: theme.bg, color: theme.fg, fontFamily: theme.font, border: `1px solid ${theme.muted}`, padding: 8 }}>
        {blocks.map((b) => (
          <div key={`${b.index}-${b.label}`} data-wire-kind={b.kind} style={{ height: b.height, marginBottom: 6, padding: 6, background: b.kind === 'hero' || b.kind === 'cta' ? theme.accent : theme.muted, color: b.kind === 'hero' || b.kind === 'cta' ? theme.bg : theme.fg, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span>{b.label}</span>
            <span>
              <button type="button" aria-label={`${t('planner.wire.up')}: ${b.label}`} onClick={() => setPlan(moveSection(plan, page.id, b.index, -1))} disabled={b.index === 0}>↑</button>{' '}
              <button type="button" aria-label={`${t('planner.wire.down')}: ${b.label}`} onClick={() => setPlan(moveSection(plan, page.id, b.index, 1))} disabled={b.index === blocks.length - 1}>↓</button>{' '}
              <select aria-label={`${t('planner.wire.swap')}: ${b.label}`} value="" onChange={(e) => { if (e.target.value) setPlan(swapSection(plan, page.id, b.index, e.target.value)) }}>
                <option value="">{t('planner.wire.swap')}</option>
                {SECTION_CHOICES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </span>
          </div>
        ))}
      </div>
      <p>
        <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label={t('planner.add')}>{SECTION_CHOICES.map((c) => <option key={c} value={c}>{c}</option>)}</select>{' '}
        <button type="button" onClick={() => setPlan({ ...plan, pages: plan.pages.map((p) => (p.id === page.id ? { ...p, sections: [...p.sections, choice].slice(0, 12) } : p)) })}>{t('planner.add')}</button>{' '}
        <button type="button" onClick={onClose}>{t('planner.wire.close')}</button>
      </p>
    </section>
  )
}
