import React from 'react'
import { redirect } from 'next/navigation'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { ProgressRing } from '@/admin/ui/ProgressMeter'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { award } from '@/features/rewards/award'
import { scoreAwards } from '@/features/rewards/milestones'
import { siteToday } from '@/features/rewards/breaks'
import { canFixPart, canSeeScore, scoreDaysAgo, type ScorePart } from '@/features/siteScore/model'
import { isOlderThan, loadSiteScore, refreshSiteScore } from '@/features/siteScore/store'

import './site-score.css'

/** /admin/site-score: the 0 to 100 score and every point lost with the fix. A score over an hour old is worked out again. */
export async function SiteScoreView() {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user) || !canSeeScore(context)) redirect(adminHref('', await getAdminRoot()))

  const ui = await getAdminUi()
  const now = new Date()
  let score = await loadSiteScore()
  if (isOlderThan(score, 1, now)) {
    score = await refreshSiteScore(context.engine as never, now).catch((error: unknown) => {
      console.error('Could not work out the site score:', error)
      return score
    })
  }

  // The store keeps one row per mark, so asking again does nothing.
  if (score) award(context.user, ...scoreAwards(score.score))

  const before = score ? scoreDaysAgo(score.history, 30, await siteToday(now)) : null
  const change = score && before !== null ? score.score - before : null
  const gaps = score?.gaps.filter((gap) => canFixPart(context, gap.key)) ?? []
  const name = (key: ScorePart) => ui.t(`siteScore.part.${key}`)

  return (
    <div className="eg-score">
      <header className="eg-score__head">
        {score && <ProgressRing label={ui.t('siteScore.title')} value={score.score} />}
        <div>
          <h1>{ui.t('siteScore.title')}</h1>
          <p>{score ? ui.t('siteScore.intro') : ui.t('siteScore.notYet')}</p>
          {change !== null && <p>{ui.t('siteScore.change', { change: change > 0 ? `+${change}` : String(change) })}</p>}
        </div>
      </header>

      {score && gaps.length === 0 && <p>{ui.t('siteScore.perfect')}</p>}

      {gaps.length > 0 && (
        <ul className="eg-score__gaps">
          {gaps.map((gap) => (
            <li key={gap.key}>
              <div>
                <h2>{name(gap.key)}</h2>
                <p>{ui.t(`siteScore.help.${gap.key}`)}</p>
                <p className="eg-score__meta">
                  <strong>{ui.t('siteScore.lost', { points: gap.lost })}</strong>
                  {gap.count > 0 && <span>{ui.t('siteScore.count', { count: gap.count })}</span>}
                </p>
              </div>
              <AdminLink aria-label={`${ui.t(gap.count > 0 ? 'siteScore.fix' : 'siteScore.check')}: ${name(gap.key)}`} className="btn btn--primary" path={gap.path}>
                {ui.t(gap.count > 0 ? 'siteScore.fix' : 'siteScore.check')}
              </AdminLink>
            </li>
          ))}
        </ul>
      )}

      {score && score.good.length > 0 && (
        <section>
          <h2>{ui.t('siteScore.good')}</h2>
          <ul className="eg-score__good">
            {score.good.map((key) => (
              <li key={key}>{name(key)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
