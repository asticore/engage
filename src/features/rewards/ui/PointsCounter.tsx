'use client'

import { useAdminT, useAdminUi } from '@/admin/i18n/AdminUiProvider'
import { REWARD_ACTIONS, type RewardRule } from '@/features/rewards/rewardActions'
import { levelOf } from '@/features/rewards/levels'
import { downloadLevelCard } from './levelCard'
import { usePointsState } from './pointsStore'
import './points.css'

/** What earns points, highest first. */
const RULES: RewardRule[] = Object.values<RewardRule>(REWARD_ACTIONS).filter((rule) => rule.points > 0).sort((a, b) => b.points - a.points)

/**
 * The points number in the sidebar (or top bar). Shows the server total until the listener has set the live total,
 * so the first paint has no flash. Opens a popover that explains how points are earned.
 */
export function PointsCounter({ id, total }: { id: string; total: number }) {
  const t = useAdminT()
  const { locale } = useAdminUi()
  const live = usePointsState()
  const shown = live.total ?? total
  const panelId = `points-how-${id}`
  const { level, name, next } = levelOf(shown)

  return (
    <>
      <button
        aria-label={t('rewards.pointsCount', { count: shown })}
        className="points-counter"
        data-points-counter
        popoverTarget={panelId}
        type="button"
      >
        <svg className="points-counter__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.4 1.3-6.6L2.5 9.4l6.6-.8z" fill="currentColor" />
        </svg>
        <span className={live.bump > 0 ? 'points-counter__value points-counter__value--pulse' : 'points-counter__value'} key={live.bump}>
          {shown.toLocaleString(locale)}
        </span>
      </button>
      <div className="points-how" id={panelId} popover="auto">
        <p className="points-how__level">{t('rewards.level.current', { count: level, name: t(name) })}</p>
        {next ? <p className="points-how__next">{t('rewards.level.next', { count: next.at - shown, name: t(next.name) })}</p> : null}
        {level > 1 ? (
          <button className="points-how__card" onClick={() => downloadLevelCard(level, t('rewards.level.share', { name: t(name) }), t(name))} type="button">
            {t('rewards.level.download')}
          </button>
        ) : null}
        <h2 className="points-how__title">{t('rewards.howTitle')}</h2>
        <table className="points-how__table">
          <tbody>
            {RULES.map((rule) => (
              <tr key={rule.label}>
                <th scope="row">{t(rule.label)}</th>
                <td>{`+${rule.points}`}</td>
                <td>{rule.dailyCap ? t('rewards.perDay', { count: rule.dailyCap }) : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="points-how__note">{t('rewards.howNote')}</p>
      </div>
    </>
  )
}

export default PointsCounter
