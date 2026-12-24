import { getAdminRoot } from '@/features/security/settings'
import React, { Suspense } from 'react'
import Link from 'next/link'
import type { AdminViewServerProps, Engine, EngineRequest, TypedUser } from '@/engine'

import {
  readFeatureFlags,
  resolveEntityGroups,
  type ResolvedEntity,
  type ResolvedGroup,
} from '@/components/admin/shared/resolveEntities'

import {
  countByDay,
  formatRelativeTime,
  getCreatedTimes,
  getRecentActivity,
  getStatTiles,
  statTileCount,
  greetingFor,
  startOfDays,
  type ActivityRow,
  type DailyCount,
  type StatTile,
} from './dashboardData'
import { AdminBarChart, type AdminBarDatum } from '@/admin/charts/AdminBarChart'
import type { AdminUiServer } from '@/admin/i18n/serverUi'

import { getAdminContext } from '@/admin/auth'
import { loadApprovalSettings } from '@/features/approval/settings'
import { loadReviewQueue, type ReviewEngine } from '@/features/approval/handlers'
import { viewerFromContext } from '@/features/approval/viewer'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { GoogleMonthCharts } from '@/features/google/dashboard/GoogleMonthCharts.nossr'
import { loadHomeTasks } from '@/features/gettingStarted/homeTasks'
import { HomeTaskList } from '@/features/taskboard/HomeTaskList'
import { SetupQuestionnaireHost } from '@/admin/views/setup/SetupQuestionnaireHost'
import { setupQuestionnairePending } from '@/features/setup/load'
import { areaForSlug } from '@/admin/adminArea'
import { loadSiteDetails } from '@/features/site/details'
import { AdminLink } from '@/admin/adminRoute/AdminLink'

import { SkeletonRows, SkeletonTiles } from '@/admin/ui/Skeleton'

import { HomeIcon } from './HomeIcon'
import { loadHomeSlots } from './homeSlots'
import { pickNextStep } from './nextStep'
import { StatTileLink } from './StatTileLink'
import './home.css'

/**
 * The portal's landing page.
 *
 * Replaces the engine's default card grid, which listed every collection and
 * global as an equally-sized box - fine as a directory, useless as a starting
 * point. The coloured band greets you, one card names the next thing to do, and
 * then come the numbers, what you most likely came to do, what needs you, what
 * changed, and the charts. The sidebar already links every page, so
 * there is no second index here.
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
    <div className="eg-home__panel">
      <h3 className="eg-home__panel-title">{title}</h3>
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

const StatTiles = async ({ read, ui }: { read: Promise<StatTile[]>; ui: AdminUiServer }) => (
  <div className="eg-home__tiles">
    {(await read).map((stat) => (
      <StatTileLink key={stat.slug} locale={ui.locale} t={ui.t} tile={stat} />
    ))}
  </div>
)

const RecentActivity = async ({ read, now }: { read: Promise<ActivityRow[]>; now: Date }) => {
  const recent = await read
  return recent.length === 0 ? (
    <p className="eg-home__empty">Nothing has been edited yet. Create a page to get started.</p>
  ) : (
    <div className="eg-home__table-wrap">
      <table className="eg-home__table">
        <thead>
          <tr>
            <th scope="col">Title</th>
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col">Updated</th>
          </tr>
        </thead>
        <tbody>
          {recent.map((row) => (
            <tr key={row.id}>
              <td>
                <Link href={row.href}>{row.title}</Link>
              </td>
              <td className="eg-home__muted">{row.typeLabel}</td>
              <td>
                {row.status ? (
                  <span className={`eg-home__status eg-home__status--${row.status}`}>
                    {row.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                ) : (
                  <span className="eg-home__muted">-</span>
                )}
              </td>
              <td className="eg-home__muted">{formatRelativeTime(row.updatedAt, now.getTime())}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type TasksArgs = {
  context: Awaited<ReturnType<typeof getAdminContext>>
  engine: Engine
  user: TypedUser | null
  flags: Awaited<ReturnType<typeof readFeatureFlags>>
  today: string
}

async function readHomeTasks({ context, engine, user, flags, today }: TasksArgs) {
  // The review card appears only while content approval is on, and only for people who can read the queue.
  const reviewViewer = viewerFromContext(context)
  const reviewSettings = await loadApprovalSettings(engine as unknown as ReviewEngine)
  const reviewRows =
    reviewViewer && reviewSettings.enabled && (reviewViewer.isAdmin || reviewViewer.can('review', 'read'))
      ? await loadReviewQueue({ engine: engine as unknown as ReviewEngine, viewer: reviewViewer, settings: reviewSettings, limit: 6 })
      : null

  const homeTasks = await loadHomeTasks({ engine, user, isAdmin: Boolean(context.isAdmin), flags })
  // Everything waiting for approval shows in Tasks. A review that already has a task is not listed twice.
  const tasked = new Set((homeTasks?.tasks ?? []).filter((task) => task.kind === 'approval').map((task) => `${task.meta.collection}:${task.meta.docId}`))
  const reviews = (reviewRows ?? []).filter((row) => !tasked.has(`${row.collection}:${row.id}`))

  const nextStep = homeTasks ? pickNextStep(homeTasks.tasks, homeTasks.me, today) : null

  return { homeTasks, reviews, nextStep }
}

type TasksRead = ReturnType<typeof readHomeTasks>

const NextStep = async ({ read, ui }: { read: TasksRead; ui: AdminUiServer }) => {
  const { nextStep } = await read
  if (!nextStep) return null
  return (
    <section aria-labelledby="eg-home-next" className="eg-home__next">
      <span className="eg-home__next-icon">
        <HomeIcon name="flag" />
      </span>
      <div className="eg-home__next-text">
        <h2 id="eg-home-next">{ui.t('home.nextStep')}</h2>
        <p className="eg-home__next-title">{nextStep.title}</p>
        {nextStep.description && <p className="eg-home__next-help">{nextStep.description}</p>}
      </div>
      <AdminLink aria-label={`${ui.t('home.nextStepStart')}: ${nextStep.title}`} className="btn btn--primary" path={nextStep.href}>
        {ui.t('home.nextStepStart')}
      </AdminLink>
    </section>
  )
}

const Tasks = async ({ isAdmin, read, userId }: { isAdmin: boolean; read: TasksRead; userId: number }) => {
  const { homeTasks, reviews } = await read
  if (!homeTasks && reviews.length === 0) return null
  return (
    <section>
      <h2 className="eg-home__heading">Tasks</h2>
      <HomeTaskList {...(homeTasks ?? { tasks: [], people: [], me: { id: userId, isAdmin }, taskboardOn: false })} reviews={reviews} />
    </section>
  )
}

type TimesRead = ReturnType<typeof getCreatedTimes>

const Trends = async ({ now, orders, submissions, ui }: { now: Date; orders: TimesRead; submissions: TimesRead; ui: AdminUiServer }) => {
  const [orderTimes, submissionTimes] = await Promise.all([orders, submissions])
  const ordersTrend = countByDay(orderTimes, TREND_DAYS, now)
  const submissionsTrend = countByDay(submissionTimes, TREND_DAYS, now)
  if (!ordersTrend && !submissionsTrend) return null
  return (
    <section className="eg-home__deferred">
      <h2 className="eg-home__heading">{ui.t('chart.trendTitle')}</h2>
      <div className="eg-home__charts">
        {ordersTrend && <TrendCard title={ui.t('chart.trendOrders')} series={ordersTrend} ui={ui} />}
        {submissionsTrend && <TrendCard title={ui.t('chart.trendSubmissions')} series={submissionsTrend} ui={ui} />}
      </div>
    </section>
  )
}

export const Dashboard: React.FC<AdminViewServerProps> = async (props) => {
  const ui = await getAdminUi()
  const { i18n, engine: realEngine, permissions, user, visibleEntities } = props
  // Every read below is checked against this person's access. Without the user they run as an anonymous visitor.
  const req = { user } as unknown as EngineRequest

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

  const now = new Date()
  // Read once for both the 30-day chart and the orders tile.
  const trendSince = startOfDays(TREND_DAYS, now)
  const ordersCreated = flags.ecommerce ? getCreatedTimes(engine, 'orders', trendSince, req) : Promise.resolve(null)

  // All read-only and independent, so there is no reason to wait for one
  // before starting the other. The 30-day trend exists only while its feature
  // is on, and is left out when the read is refused.
  // The stat tiles and recent activity are not awaited here: they stream in behind skeletons of the same size.
  const statsRead = getStatTiles(engine, groups, now, ordersCreated, req)
  const recentRead = getRecentActivity(engine, groups, RECENT_LIMIT, req)
  const tileCount = statTileCount(groups)

  const submissionsRead = flags.forms ? getCreatedTimes(engine, 'form-submissions', trendSince, req) : Promise.resolve(null)

  const [slots, timeZone] = await Promise.all([
    loadHomeSlots({ engine, user: user as TypedUser | null, flags, t: ui.t }),
    loadSiteDetails().then((details) => details.timezone, (): null => null),
  ])
  const reviewContext = await getAdminContext()
  // Tasks and the review queue are not awaited: they stream in behind skeletons. Both places that use them share this read.
  const tasksRead = readHomeTasks({ context: reviewContext, engine, user: user as TypedUser | null, flags, today: now.toISOString().slice(0, 10) })

  const isAdmin = Boolean(reviewContext.isAdmin)
  // Fresh-install questions: admins only. Pending until answered or skipped; ?setup=1 runs them again.
  const showSetup = Boolean(reviewContext.isAdmin)
  const setupPending = showSetup ? await setupQuestionnairePending(engine as never) : false
  const setupRequested = String(props.searchParams?.setup ?? '') === '1'

  const quickCreates = QUICK_CREATE_SLUGS.map((slug) => findEntity(groups, slug)).filter(
    (entity): entity is ResolvedEntity & { createHref: string } => Boolean(entity?.createHref),
  )

  const pageCreateHref = findEntity(groups, 'pages')?.createHref

  // `user` is typed loosely across auth collections; read the display fields
  // defensively rather than asserting a shape this view does not own.
  const account = user as { email?: string; name?: string; displayName?: string | null } | null | undefined
  const displayName = account?.displayName?.trim() || account?.name || account?.email?.split('@')[0] || 'there'

  const bandSlots = [slots.streak, slots.score, slots.timeSaved].filter(Boolean)

  return (
    <div className="eg-home">
      <header className="eg-home__band">
        <div className="eg-home__greeting">
          <h1>
            {greetingFor(now, timeZone)}, {displayName}
          </h1>
          <p>Here is what is happening across your site.</p>
        </div>
        {bandSlots.length > 0 && (
          <div className="eg-home__band-slots">
            {bandSlots.map((slot, index) => (
              <React.Fragment key={index}>{slot}</React.Fragment>
            ))}
          </div>
        )}
        <a className="eg-home__view-site" href="/" rel="noreferrer" target="_blank">
          View site
        </a>
      </header>

      <Suspense fallback={null}>
        <NextStep read={tasksRead} ui={ui} />
      </Suspense>

      {slots.alert}
      {slots.tip}
      {slots.recap}
      {slots.goals}

      {tileCount > 0 && (
        <section>
          <h2 className="eg-home__heading">{ui.t('home.numbers')}</h2>
          <Suspense fallback={<SkeletonTiles count={tileCount} />}>
            <StatTiles read={statsRead} ui={ui} />
          </Suspense>
        </section>
      )}

      {quickCreates.length > 0 && (
        <section>
          <h2 className="eg-home__heading">Create</h2>
          <div className="eg-home__creates">
            {quickCreates.map((entity) => (
              <Link className="eg-home__create" data-area={areaForSlug(entity.slug)} href={entity.createHref} key={entity.slug}>
                <HomeIcon name="plus" />
                <span>New {entity.singular.toLowerCase()}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {isAdmin && (
        <section>
          <h2 className="eg-home__heading">Make a whole section</h2>
          <div className="eg-home__creates">
            {flags.siteplanner && (
              <AdminLink className="eg-home__create" data-area={areaForSlug('site-planner')} path="/site-planner">
                <HomeIcon name="plus" />
                <span>Plan a site with AI</span>
              </AdminLink>
            )}
            <AdminLink className="eg-home__create" data-area={areaForSlug('bulk-create')} path="/bulk-create">
              <HomeIcon name="plus" />
              <span>Bulk create drafts</span>
            </AdminLink>
            {pageCreateHref && (
              <Link className="eg-home__create" data-area={areaForSlug('pages')} href={pageCreateHref}>
                <HomeIcon name="plus" />
                <span>Build a page with AI</span>
              </Link>
            )}
          </div>
        </section>
      )}

      <Suspense fallback={<SkeletonRows count={4} />}>
        <Tasks isAdmin={isAdmin} read={tasksRead} userId={Number((user as { id?: unknown } | null)?.id)} />
      </Suspense>

      {slots.team}
      {slots.badges}

      <section>
        <h2 className="eg-home__heading">Recent activity</h2>
        <Suspense fallback={<SkeletonRows count={RECENT_LIMIT} />}>
          <RecentActivity now={now} read={recentRead} />
        </Suspense>
      </section>

      {showSetup && <SetupQuestionnaireHost currentFlags={flags} pending={setupPending} requested={setupRequested} />}

      {isAdmin && (
        <section className="eg-home__deferred">
          <h2 className="eg-home__heading">Website, last 30 days</h2>
          <GoogleMonthCharts />
        </section>
      )}

      {(flags.ecommerce || flags.forms) && (
        <Suspense fallback={null}>
          <Trends now={now} orders={ordersCreated} submissions={submissionsRead} ui={ui} />
        </Suspense>
      )}
    </div>
  )
}

export default Dashboard
