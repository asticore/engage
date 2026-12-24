import { AdminLink } from '@/admin/adminRoute/AdminLink'
import type { AdminUiServer } from '@/admin/i18n/serverUi'
import { ProgressBar, ProgressRing } from '@/admin/ui/ProgressMeter'
import { GOAL_RULES, isFinished, type SavedGoal } from '@/features/rewards/goals'

/** The three goals of the week with the ring they fill. */
export function WeeklyGoals({ goals, t }: { goals: SavedGoal[]; t: AdminUiServer['t'] }) {
  const finished = goals.filter(isFinished).length
  return (
    <section aria-labelledby="eg-home-goals" className="eg-home__goals">
      <div className="eg-home__goals-head">
        <ProgressRing label={t('goals.ring')} max={goals.length} text={`${finished}/${goals.length}`} value={finished} />
        <div>
          <h2 className="eg-home__heading" id="eg-home-goals">{t('goals.title')}</h2>
          <p>{t(finished === goals.length ? 'goals.allDone' : 'goals.help')}</p>
        </div>
      </div>
      <ul className="eg-home__goals-list">
        {goals.map((goal) => {
          const label = t(GOAL_RULES[goal.key].label)
          return (
            <li key={goal.key}>
              <AdminLink className="eg-home__goal" path={goal.path} prefetch={false}>
                <span className="eg-home__goal-title">{label}</span>
                <span className="eg-home__goal-count">{isFinished(goal) ? t('goals.done') : t('goals.progress', { done: goal.done, target: goal.target })}</span>
                <ProgressBar label={label} max={goal.target} value={goal.done} />
              </AdminLink>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
