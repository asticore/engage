import { getAdminRoot } from '@/features/security/settings'
import React from 'react'
import Link from 'next/link'
import type { AdminViewServerProps, Engine } from '@/engine'

import {
  readFeatureFlags,
  resolveEntityGroups,
  type ResolvedEntity,
  type ResolvedGroup,
} from '@/components/admin/shared/resolveEntities'

import {
  formatRelativeTime,
  getDailyCounts,
  getRecentActivity,
  getStatTiles,
  greetingFor,
  type DailyCount,
} from './dashboardData'
import { AdminBarChart, type AdminBarDatum } from '@/admin/charts/AdminBarChart'
import { resolveD1Binding } from '@/cms/db/connect'
import { parseSignInRange } from '@/features/security/authRange'
import { loadAccountCounts, loadAuthStats } from '@/features/security/authStats'
import type { AdminUiServer } from '@/admin/i18n/serverUi'

import { loadGettingStartedProgress } from '@/features/gettingStarted/load'
import { getAdminContext } from '@/admin/auth'
import { loadApprovalSettings } from '@/features/approval/settings'
import { loadReviewQueue, type ReviewEngine } from '@/features/approval/handlers'
import { viewerFromContext } from '@/features/approval/viewer'
import { ReviewQueueTable } from '@/features/approval/views/ReviewQueueTable'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { GettingStartedCard } from '@/features/gettingStarted/GettingStartedCard.nossr'
import { policyReviewCanShow } from '@/features/privacy/notice/policyReview'
import { PolicyReviewNotice } from '@/features/privacy/notice/PolicyReviewNotice'
import { SetupQuestionnaireHost } from '@/admin/views/setup/SetupQuestionnaireHost'
import { setupQuestionnairePending } from '@/features/setup/load'

/**
 * The portal's landing page.
 *
 * Replaces the engine's default card grid, which listed every collection and
 * global as an equally-sized box - fine as a directory, useless as a starting
 * point. This is laid out the way a CMS dashboard normally is: what you most
 * likely came to do, then how the site is doing, then what changed, and only
 * then the full grouped index.
 *
 * Everything is rendered on the server so counts and recent edits are real at
 * first paint rather than arriving after a client fetch. Which entities appear
 * comes from the same resolver as the sidebar, so a feature switched off
 * disappears from both.
 */

/** Collections that get a prominent button, in order, when creatable. */
const QUICK_CREATE_SLUGS = ['pages', 'posts', 'products', 'events', 'media']

const RECENT_LIMIT = 8
/** Days in the trend charts. */
const TREND_DAYS = 30

const PlusIcon: React.FC = () => (
  <svg aria-hidden="true" className="h-[calc(var(--base)*0.85)] w-[calc(var(--base)*0.85)] shrink-0" viewBox="0 0 16 16">
    <path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
  </svg>
)

const findEntity = (groups: ResolvedGroup[], slug: string): ResolvedEntity | undefined => {
  for (const group of groups) {
    const match = group.entities.find((entity) => entity.type === 'collections' && entity.slug === slug)
    if (match) return match
  }
  return undefined
}

/** One daily-count bar chart with its title, on the shared admin bar chart. */
const TrendCard: React.FC<{ title: string; series: DailyCount[]; ui: AdminUiServer }> = ({ title, series, ui }) => {
  const data: AdminBarDatum[] = series.map((point) => ({
    key: point.day,
    value: point.count,
    label: point.day.slice(5),
    tip: ui.t('chart.trendTip', { day: point.day, count: point.count }),
  }))
  return (
    <div className="rounded-[4px] border border-[var(--theme-elevation-150)] bg-[var(--ac-surface)] p-[calc(var(--base)*0.9)]">
      <h3 className="m-0 mb-[calc(var(--base)*0.5)] text-[calc(var(--base)*0.8)] font-semibold text-[var(--theme-elevation-800)]">{title}</h3>
      <AdminBarChart
        data={data}
        ariaLabel={ui.t('chart.trendAria', { metric: title })}
        formatTick={(tick) => String(Math.round(tick))}
        emptyText={ui.t('chart.trendNone')}
        allZeroText={ui.t('chart.trendNone')}
      />
    </div>
  )
}

export const Dashboard: React.FC<AdminViewServerProps> = async (props) => {
  const ui = await getAdminUi()
  const { i18n, engine: realEngine, permissions, user, visibleEntities } = props
  const req = props.initPageResult?.req

  if (!realEngine?.config) return null

  // This admin view always runs inside the reference engine's own admin machinery
  // (`AdminViewServerProps` is the reference engine's own type, unchanged - admin UI
  // is not part of this cutover), so `engine` here is always the real
  // vendor instance. `readFeatureFlags`/`resolveEntityGroups`/`getStatTiles`/
  // `getRecentActivity` are typed against this app's own `Engine` because
  // `AdminNav` (a sibling admin component, see its own `AdminNavProps`) is
  // typed the same loose way - both support the same find/count calls these
  // helpers make, so the cast is safe.
  const engine = realEngine as unknown as Engine

  const flags = await readFeatureFlags(engine)

  const groups = resolveEntityGroups({
    adminRoute: await getAdminRoot(),
    engine,
    flags,
    i18n,
    permissions,
    visibleEntities,
  })

  // Both are read-only and independent, so there is no reason to wait for one
  // before starting the other. Also load getting-started progress.
  const [stats, recent, gettingStartedResult, policyReviewVisible] = await Promise.all([
    getStatTiles(engine, groups, req),
    getRecentActivity(engine, groups, RECENT_LIMIT, req),
    loadGettingStartedProgress(engine, user),
    policyReviewCanShow(engine),
  ])
  const { progress: gettingStartedProgress, manualDoneIds } = gettingStartedResult

  // The review card appears only while content approval is on, and only for people who can read the queue.
  const reviewContext = await getAdminContext()
  const reviewViewer = viewerFromContext(reviewContext)
  const reviewSettings = await loadApprovalSettings(engine as unknown as ReviewEngine)
  const reviewRows =
    reviewViewer && reviewSettings.enabled && (reviewViewer.isAdmin || reviewViewer.can('review', 'read'))
      ? await loadReviewQueue({ engine: engine as unknown as ReviewEngine, viewer: reviewViewer, settings: reviewSettings, limit: 6 })
      : null

  // Fresh-install questions: admins only. Pending until answered or skipped; ?setup=1 runs them again.
  const showSetup = Boolean(reviewContext.isAdmin)
  const setupPending = showSetup ? await setupQuestionnairePending(engine as never) : false
  const setupRequested = String(props.searchParams?.setup ?? '') === '1'

  const now = new Date()

  // The 30-day trend exists only while its feature is on, and is left out when the read is refused.
  const [ordersTrend, submissionsTrend] = await Promise.all([
    flags.ecommerce ? getDailyCounts(engine, 'orders', TREND_DAYS, now, req) : Promise.resolve(null),
    flags.forms ? getDailyCounts(engine, 'form-submissions', TREND_DAYS, now, req) : Promise.resolve(null),
  ])

  // Sign-in numbers: admins only, and only while Security is on.
  const sp = (props.searchParams ?? {}) as Record<string, unknown>
  const range = parseSignInRange(sp.signinFrom, sp.signinTo, now)
  const signIns =
    reviewContext.isAdmin && flags.security
      ? await loadAuthStats((await resolveD1Binding().catch((): null => null)) as never, range.days, range.end).catch((): null => null)
      : null

  const accountCounts =
    reviewContext.isAdmin && flags.security
      ? await loadAccountCounts((await resolveD1Binding().catch((): null => null)) as never, range.days, range.end, range.to === now.toISOString().slice(0, 10) ? undefined : new Date(Date.parse(`${range.to}T00:00:00Z`) + 86400000).toISOString()).catch((): null => null)
      : null

  const quickCreates = QUICK_CREATE_SLUGS.map((slug) => findEntity(groups, slug)).filter(
    (entity): entity is ResolvedEntity & { createHref: string } => Boolean(entity?.createHref),
  )

  // `user` is typed loosely across auth collections; read the display fields
  // defensively rather than asserting a shape this view does not own.
  const account = user as { email?: string; name?: string; displayName?: string | null } | null | undefined
  const displayName = account?.displayName?.trim() || account?.name || account?.email?.split('@')[0] || 'there'

  const sectionTitleClassName =
    'mb-[calc(var(--base)*0.6)] mt-0 text-[calc(var(--base)*0.7)] font-semibold uppercase tracking-[0.08em] text-[var(--theme-elevation-500)]'
  const mutedClassName = 'whitespace-nowrap text-[var(--theme-elevation-600)]'

  return (
    <div className="flex flex-col gap-[calc(var(--base)*1.75)] px-[var(--gutter-h)] pt-[calc(var(--base)*1.5)] pb-[calc(var(--base)*3)] max-w-[1600px]">
      <header className="flex flex-wrap items-end justify-between gap-[var(--base)] border-b border-[var(--theme-elevation-150)] pb-[calc(var(--base)*0.75)]">
        <div>
          <h1 className="m-0 text-[calc(var(--base)*1.5)] leading-[1.2] font-semibold max-md:text-[calc(var(--base)*1.25)]">
            {greetingFor(now)}, {displayName}
          </h1>
          <p className="mx-0 mb-0 mt-[calc(var(--base)*0.25)] text-[calc(var(--base)*0.8)] text-[var(--theme-elevation-600)]">
            Here is what is happening across your site.
          </p>
        </div>
        <a
          className="rounded-[4px] border border-[var(--theme-elevation-200)] px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.4)] text-[calc(var(--base)*0.8)] text-[var(--theme-elevation-700)] no-underline [transition:border-color_0.15s_ease,color_0.15s_ease] hover:border-[var(--ac-gold)] hover:text-[var(--ac-gold)]"
          href="/"
          rel="noreferrer"
          target="_blank"
        >
          View site
        </a>
      </header>

      <PolicyReviewNotice visible={policyReviewVisible} />

      {showSetup && <SetupQuestionnaireHost currentFlags={flags} pending={setupPending} requested={setupRequested} />}

      <GettingStartedCard progress={gettingStartedProgress} initialDoneIds={manualDoneIds} />

      {reviewRows !== null && (
        <section>
          <h2 className={sectionTitleClassName}>{ui.t('approval.awaitingTitle')}</h2>
          <ReviewQueueTable now={now.getTime()} rows={reviewRows} t={ui.t} />
        </section>
      )}

      {quickCreates.length > 0 && (
        <section>
          <h2 className={sectionTitleClassName}>Create</h2>
          <div className="flex flex-wrap gap-[calc(var(--base)*0.5)]">
            {quickCreates.map((entity) => (
              <Link
                className="inline-flex items-center gap-[calc(var(--base)*0.35)] rounded-[4px] border border-[var(--ac-gold)] px-[calc(var(--base)*0.9)] py-[calc(var(--base)*0.5)] text-[calc(var(--base)*0.82)] font-medium text-[var(--ac-gold)] no-underline [transition:background-color_0.15s_ease,color_0.15s_ease] hover:bg-[var(--ac-gold)] hover:text-[var(--theme-elevation-0)]"
                href={entity.createHref}
                key={entity.slug}
              >
                <PlusIcon />
                <span>New {entity.singular.toLowerCase()}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {stats.length > 0 && (
        <section>
          <h2 className={sectionTitleClassName}>At a glance</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-[calc(var(--base)*0.5)] max-md:grid-cols-[repeat(auto-fill,minmax(120px,1fr))]">
            {stats.map((stat) => (
              <Link
                className="flex flex-col gap-[calc(var(--base)*0.15)] rounded-[4px] border border-[var(--theme-elevation-150)] bg-[var(--ac-surface)] px-[calc(var(--base)*0.9)] py-[calc(var(--base)*0.75)] no-underline [transition:border-color_0.15s_ease] hover:border-[var(--ac-gold)]"
                href={stat.href}
                key={stat.slug}
              >
                <span className="text-[calc(var(--base)*1.4)] font-semibold leading-[1.1] text-[var(--theme-elevation-900)]">
                  {stat.count.toLocaleString()}
                </span>
                <span className="text-[calc(var(--base)*0.72)] text-[var(--theme-elevation-600)]">{stat.label}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {signIns && (
        <section>
          <h2 className={sectionTitleClassName}>{ui.t('signins.title', { from: range.from, to: range.to })}</h2>
          <form method="get" className="mb-[calc(var(--base)*0.75)] flex flex-wrap items-end gap-[calc(var(--base)*0.5)]">
            <label>
              {ui.t('signins.from')} <input type="date" name="signinFrom" defaultValue={range.from} max={range.to} />
            </label>
            <label>
              {ui.t('signins.to')} <input type="date" name="signinTo" defaultValue={range.to} />
            </label>
            <button type="submit">{ui.t('signins.apply')}</button>
            {range.custom && <a href="?">{ui.t('signins.reset')}</a>}
          </form>
          {accountCounts && (
            <p className="m-0 mb-[calc(var(--base)*0.75)]">
              <strong>{accountCounts.signUps}</strong> new sign-ups in these {range.days} days. <strong>{accountCounts.activeSessions}</strong> signed-in sessions that have not expired yet.
            </p>
          )}
          <div className="grid grid-cols-1 gap-[calc(var(--base)*1)] md:grid-cols-2">
            <TrendCard title={`Failed sign-ins (${signIns.failedTotal})`} series={signIns.days.map((d) => ({ day: d.day, count: d.failed }))} ui={ui} />
            <div className="rounded-[4px] border border-[var(--theme-elevation-150)] bg-[var(--ac-surface)] p-[calc(var(--base)*0.9)]">
              <h3 className="m-0 mb-[calc(var(--base)*0.5)] text-[calc(var(--base)*0.8)] font-semibold text-[var(--theme-elevation-800)]">Sign-in methods used ({signIns.successTotal})</h3>
              {signIns.methods.length === 0 ? (
                <p className="m-0">No sign-ins recorded.</p>
              ) : (
                <ul className="m-0 grid list-none gap-[calc(var(--base)*0.4)] p-0">
                  {signIns.methods.map((m) => (
                    <li key={m.id} className="flex items-center gap-[calc(var(--base)*0.5)]">
                      <span className="w-[10rem] shrink-0">{m.label}</span>
                      <span aria-hidden="true" className="h-[0.6rem] rounded-[2px] bg-[var(--ac-gold)]" style={{ width: `${Math.max(4, Math.round((m.count / signIns.methods[0].count) * 100))}%` }} />
                      <span>{m.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {(ordersTrend || submissionsTrend) && (
        <section>
          <h2 className={sectionTitleClassName}>{ui.t('chart.trendTitle')}</h2>
          <div className="grid grid-cols-1 gap-[calc(var(--base)*1)] md:grid-cols-2">
            {ordersTrend && <TrendCard title={ui.t('chart.trendOrders')} series={ordersTrend} ui={ui} />}
            {submissionsTrend && <TrendCard title={ui.t('chart.trendSubmissions')} series={submissionsTrend} ui={ui} />}
          </div>
        </section>
      )}

      <section>
        <h2 className={sectionTitleClassName}>Recently edited</h2>
        {recent.length === 0 ? (
          <p className="m-0 rounded-[4px] border border-dashed border-[var(--theme-elevation-200)] p-[calc(var(--base)*1.25)] text-[calc(var(--base)*0.82)] text-[var(--theme-elevation-600)]">
            Nothing has been edited yet. Create a page to get started.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[4px] border border-[var(--theme-elevation-150)] bg-[var(--ac-surface)]">
            <table className="w-full border-collapse text-[calc(var(--base)*0.8)]">
              <thead>
                <tr>
                  <th
                    className="whitespace-nowrap border-b border-[var(--theme-elevation-150)] px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.55)] text-left text-[calc(var(--base)*0.68)] font-semibold uppercase tracking-[0.06em] text-[var(--theme-elevation-500)]"
                    scope="col"
                  >
                    Title
                  </th>
                  <th
                    className="whitespace-nowrap border-b border-[var(--theme-elevation-150)] px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.55)] text-left text-[calc(var(--base)*0.68)] font-semibold uppercase tracking-[0.06em] text-[var(--theme-elevation-500)]"
                    scope="col"
                  >
                    Type
                  </th>
                  <th
                    className="whitespace-nowrap border-b border-[var(--theme-elevation-150)] px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.55)] text-left text-[calc(var(--base)*0.68)] font-semibold uppercase tracking-[0.06em] text-[var(--theme-elevation-500)]"
                    scope="col"
                  >
                    Status
                  </th>
                  <th
                    className="whitespace-nowrap border-b border-[var(--theme-elevation-150)] px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.55)] text-left text-[calc(var(--base)*0.68)] font-semibold uppercase tracking-[0.06em] text-[var(--theme-elevation-500)]"
                    scope="col"
                  >
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody>
                {recent.map((row, index) => {
                  const isLast = index === recent.length - 1
                  const tdClassName = `px-[calc(var(--base)*0.8)] py-[calc(var(--base)*0.55)] align-middle ${
                    isLast ? '' : 'border-b border-[var(--theme-elevation-100)]'
                  }`
                  return (
                    <tr key={row.id} className="hover:bg-[var(--ac-ground)]">
                      <td className={tdClassName}>
                        <Link
                          className="font-medium text-[var(--theme-elevation-900)] no-underline hover:text-[var(--ac-gold)]"
                          href={row.href}
                        >
                          {row.title}
                        </Link>
                      </td>
                      <td className={`${tdClassName} ${mutedClassName}`}>{row.typeLabel}</td>
                      <td className={tdClassName}>
                        {row.status ? (
                          <span
                            className={`inline-block whitespace-nowrap rounded-[3px] px-[calc(var(--base)*0.45)] py-[calc(var(--base)*0.15)] text-[calc(var(--base)*0.68)] font-medium ${
                              row.status === 'published'
                                ? 'bg-[color-mix(in_srgb,var(--ac-gold)_14%,transparent)] text-[var(--ac-gold)]'
                                : 'bg-[var(--theme-elevation-100)] text-[var(--theme-elevation-600)]'
                            }`}
                          >
                            {row.status === 'published' ? 'Published' : 'Draft'}
                          </span>
                        ) : (
                          <span className={mutedClassName}>-</span>
                        )}
                      </td>
                      <td className={`${tdClassName} ${mutedClassName}`}>
                        {formatRelativeTime(row.updatedAt, now.getTime())}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* All groups (Content, Shop, Members, Courses, Settings, Other) */}
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className={sectionTitleClassName}>{group.label}</h2>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-[calc(var(--base)*0.3)] p-0">
            {group.entities.map((entity) => (
              <li
                className="flex items-stretch overflow-hidden rounded-[4px] border border-[var(--theme-elevation-150)] bg-[var(--ac-surface)] [transition:border-color_0.15s_ease] hover:border-[var(--theme-elevation-300)]"
                key={`${entity.type}:${entity.slug}`}
              >
                <Link
                  className="flex-1 px-[calc(var(--base)*0.75)] py-[calc(var(--base)*0.5)] text-[calc(var(--base)*0.8)] text-[var(--theme-elevation-800)] no-underline hover:text-[var(--ac-gold)]"
                  href={entity.href}
                >
                  {entity.label}
                </Link>
                {entity.createHref && (
                  <Link
                    aria-label={`Create a new ${entity.singular.toLowerCase()}`}
                    className="flex w-[calc(var(--base)*2)] items-center justify-center border-l border-[var(--theme-elevation-150)] text-[var(--theme-elevation-500)] no-underline [transition:background-color_0.15s_ease,color_0.15s_ease] hover:bg-[var(--ac-gold)] hover:text-[var(--theme-elevation-0)]"
                    href={entity.createHref}
                    title={`New ${entity.singular.toLowerCase()}`}
                  >
                    <PlusIcon />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export default Dashboard
