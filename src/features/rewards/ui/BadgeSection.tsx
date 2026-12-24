import type { AdminUiServer } from '@/admin/i18n/serverUi'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { badgeRule, nextBadge, type Badge, type BadgeId } from '@/features/rewards/badges'

import type { Level } from '@/features/rewards/levels'

import './badges.css'

/** Drawn for Engage, on a 24 by 24 grid. */
const ICONS: Record<BadgeId, string> = {
  'first-page': 'M7 3.5h7l4 4v13H7zM14 3.5v4h4M10 12h5M10 15.5h5',
  'posts-10': 'M4.5 19.5l1-4.5L15.5 5a2.1 2.1 0 0 1 3.5 3.5L9 18.5zM13.5 7l3.5 3.5',
  'first-sale': 'M5.5 8.5h13l1 12h-15zM8.5 11V7a3.5 3.5 0 0 1 7 0v4',
  'orders-100': 'M4 8l8-4.5L20 8v8.5L12 21l-8-4.5zM4 8l8 4.5L20 8M12 12.5V21',
  'visitors-1000': 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.3-4 3-6 6.5-6s6.2 2 6.5 6M15.5 4.5a3.5 3.5 0 0 1 0 6.3M18 14.8c2 .9 3.3 2.7 3.5 5.2',
  'automations-5': 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
  'seo-perfect': 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5l5 5M7.8 10.5l2 2 3.4-3.8',
  'streak-52': 'M12.5 2.5c.7 3.5 6 5.8 6 11.5a6.5 6.5 0 0 1-13 0c0-2.6 1.2-4.4 2.7-5.9.3 1.7 1 2.6 1.9 3.1-.3-3.5.4-6.5 2.4-8.7z',
}

function BadgeCard({ badge, ui }: { badge: Badge; ui: AdminUiServer }) {
  const rule = badgeRule(badge.id)
  const number = (value: number): string => value.toLocaleString(ui.locale)
  const open = !badge.earnedOn
  const progress = open && rule.progress && badge.value !== null && badge.goal > 0 ? ui.t(rule.progress, { count: number(badge.value), goal: number(badge.goal) }) : null
  return (
    <li className={open ? 'badge-card badge-card--open' : `badge-card badge-card--${rule.colour}`}>
      <span className="badge-card__medal">
        <svg aria-hidden="true" fill="none" focusable="false" height="28" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="28">
          <path d={ICONS[badge.id]} />
        </svg>
      </span>
      <span className="badge-card__text">
        <strong>{ui.t(rule.name)}</strong>
        {badge.earnedOn ? (
          <span>{ui.t('rewards.badge.earned', { date: new Date(`${badge.earnedOn}T00:00:00Z`).toLocaleDateString(ui.locale, { dateStyle: 'medium', timeZone: 'UTC' }) })}</span>
        ) : (
          <span>{ui.t(rule.hint)}</span>
        )}
        {progress ? (
          <>
            <progress aria-hidden="true" className="badge-card__bar" max={badge.goal} value={badge.value ?? 0} />
            <span className="badge-card__progress">{progress}</span>
          </>
        ) : null}
      </span>
    </li>
  )
}

export type TrophyStats = { weekPoints: number; longest: number; total: number; level: Level }

/**
 * The trophy room: this week's numbers, the earned badges and the next one with its progress. Home shows that much;
 * My preferences (`all`) lists the badges still open too. Rendered on the server, no script in the browser.
 */
export function BadgeSection({ all = false, badges, stats, ui }: { all?: boolean; badges: Badge[]; stats?: TrophyStats | null; ui: AdminUiServer }) {
  const earned = badges.filter((b) => b.earnedOn)
  const next = nextBadge(badges)
  const later = all ? badges.filter((b) => !b.earnedOn && b !== next) : []
  if (!stats && earned.length === 0 && !next) return null
  const grid = (list: Badge[]) => (
    <ul className="badge-grid">
      {list.map((badge) => (
        <BadgeCard badge={badge} key={badge.id} ui={ui} />
      ))}
    </ul>
  )
  return (
    <section className={all ? 'my-prefs__card' : undefined}>
      <h2 className={all ? undefined : 'eg-home__heading'}>{ui.t('rewards.trophy.title')}</h2>
      {all ? <p>{ui.t('rewards.badge.help')}</p> : null}
      {stats ? (
        <dl className="trophy-stats">
          <div>
            <dt>{ui.t('rewards.level.current', { count: stats.level.level.toLocaleString(ui.locale), name: ui.t(stats.level.name) })}</dt>
            <dd>{ui.t('rewards.pointsCount', { count: stats.total.toLocaleString(ui.locale) })}</dd>
            {stats.level.next ? (
              <dd className="trophy-stats__next">
                {ui.t('rewards.level.next', { count: (stats.level.next.at - stats.total).toLocaleString(ui.locale), name: ui.t(stats.level.next.name) })}
              </dd>
            ) : null}
          </div>
          <div>
            <dt>{ui.t('rewards.trophy.weekPoints')}</dt>
            <dd>{stats.weekPoints.toLocaleString(ui.locale)}</dd>
          </div>
          <div>
            <dt>{ui.t('rewards.trophy.longest')}</dt>
            <dd>{stats.longest.toLocaleString(ui.locale)}</dd>
          </div>
        </dl>
      ) : null}
      {earned.length > 0 ? (
        <>
          <h3 className="trophy-heading">{ui.t('rewards.badge.title')}</h3>
          {grid(earned)}
        </>
      ) : null}
      {next ? (
        <>
          <h3 className="trophy-heading">{ui.t('rewards.trophy.next')}</h3>
          {grid([next])}
        </>
      ) : null}
      {later.length > 0 ? <div className="trophy-later">{grid(later)}</div> : null}
      {all ? null : (
        <AdminLink className="badge-all" path="/settings/my-preferences" prefetch={false}>
          {ui.t('rewards.badge.all')}
        </AdminLink>
      )}
    </section>
  )
}
