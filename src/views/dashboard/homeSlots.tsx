import type { ReactNode } from 'react'

import { getAdminContext } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import type { AdminUiServer } from '@/admin/i18n/serverUi'
import { SiteScoreChip } from '@/admin/ui/SiteScoreChip'
import { StreakChip } from '@/admin/ui/StreakChip'
import { resolveD1Binding } from '@/cms/db/connect'
import { nextTip } from '@/features/automations/tips'
import { TipLine } from '@/features/automations/ui/TipLine'
import '@/features/automations/ui/automations.css'
import type { Engine, TypedUser } from '@/engine'
import type { FeatureFlags } from '@/features/registry'
import { goalRights } from '@/features/rewards/goalAutomations'
import type { Can } from '@/features/rewards/goals'
import { loadGoals } from '@/features/rewards/goalStore'
import { loadMondayRecap } from '@/features/rewards/recap'
import { loadTeamBoard } from '@/features/rewards/teamBoard'
import { loadBadges, loadTrophyStats } from '@/features/rewards/badgeStore'
import { ensureNoteAutomation } from '@/features/rewards/noteAutomation'
import { loadStreak } from '@/features/rewards/streakStore'
import { BadgeSection } from '@/features/rewards/ui/BadgeSection'
import type { LockUser } from '@/features/roles/locks'
import { formatMinutes } from '@/features/timeSaved/model'
import { minutesSavedThisMonth } from '@/features/timeSaved/store'
import { canSeeScore } from '@/features/siteScore/model'
import { loadSiteScore } from '@/features/siteScore/store'

import { countFailing } from '@/features/automations/store'
import { AutomationAlert } from './AutomationAlert'
import { RecapCard } from './RecapCard'
import { TeamBoard } from './TeamBoard'
import { WeeklyGoals } from './WeeklyGoals'

/**
 * Places on Home for parts that are built on their own. A part that is off, or not built yet, leaves its key out and
 * Home draws nothing in its place: never a placeholder number.
 *
 * `streak`, `score` and `timeSaved` sit in the top band, which is always dark, so they need light text.
 * `goals` is a full-width section between the next step and the numbers.
 * `alert` is a red line above everything else in the body, when an automation is failing.
 * `recap` is a section above the goals, on Mondays only.
 * `team` and `badges` are sections after the tasks: this week's team board and the badge grid.
 *
 * Streak, goals, badges and the team board belong to the game layer: ask `src/features/rewards/gate.ts` before filling them.
 */
export type HomeSlots = { streak?: ReactNode; score?: ReactNode; timeSaved?: ReactNode; alert?: ReactNode; recap?: ReactNode; goals?: ReactNode; team?: ReactNode; badges?: ReactNode; tip?: ReactNode }

export type HomeSlotArgs = { engine: Engine; user: TypedUser | null; flags: Partial<FeatureFlags>; t: AdminUiServer['t'] }

export async function loadHomeSlots({ engine, user, flags, t }: HomeSlotArgs): Promise<HomeSlots> {
  // The gate is asked inside, and the read is shared with the sidebar's chip. A failure must not take Home down.
  const person = user as unknown as LockUser
  const [streak, goals, board, badges, ui, score, recap, failing, savedMinutes, tip] = await Promise.all([
    loadStreak(person).catch((): null => null),
    loadGoalsSlot(person, flags).catch((): null => null),
    user ? loadTeamBoard(person) : null,
    loadBadges(person, Boolean(flags.ecommerce)),
    getAdminUi(),
    loadHomeScore().catch((): null => null),
    loadMondayRecap(person).catch((): null => null),
    loadFailing(),
    resolveD1Binding().then((d1) => minutesSavedThisMonth(d1)).catch((): number => 0),
    loadTip(engine).catch((): null => null),
  ])
  const trophies = badges ? await loadTrophyStats(person) : null
  return {
    ...(tip ? { tip: <TipLine tip={tip} /> } : {}),
    ...(streak ? { streak: <StreakChip initial={streak} /> } : {}),
    ...(goals ? { goals } : {}),
    ...(score ? { score: <SiteScoreChip score={score.score} /> } : {}),
    ...(failing ? { alert: <AutomationAlert failing={failing} /> } : {}),
    ...(savedMinutes > 0 ? { timeSaved: <p className="eg-home__saved">{t('home.timeSaved', { time: formatMinutes(savedMinutes) })}</p> } : {}),
    ...(recap ? { recap: <RecapCard recap={recap} t={t} /> } : {}),
    ...(board ? { team: <TeamBoard rows={board} me={Number((user as { id?: unknown } | null)?.id)} t={t} /> } : {}),
    ...(badges ? { badges: <BadgeSection badges={badges} stats={trophies} ui={ui} /> } : {}),
  }
}

async function loadGoalsSlot(user: LockUser, flags: HomeSlotArgs['flags']): Promise<ReactNode> {
  const context = await getAdminContext()
  const goals = await loadGoals(user, context.isAdmin, goalRights(context.can as unknown as Can, Boolean(flags.blog)))
  if (!goals) return null
  // The built-in weekly note, on by default, is added the first time someone with the game layer opens Home.
  await ensureNoteAutomation((await resolveD1Binding()) as never).catch((error: unknown) => console.error('Could not add the weekly note automation:', error))
  return <WeeklyGoals goals={goals} t={(await getAdminUi()).t} />
}

/** Admins only, as only they can open Automations. A site with no automations yet counts none. */
async function loadFailing(): Promise<number> {
  try {
    if (!(await getAdminContext()).isAdmin) return 0
    return await countFailing((await resolveD1Binding()) as never)
  } catch {
    return 0
  }
}

/** Admins only, as switching a recipe on is. */
async function loadTip(engine: Engine) {
  if (!(await getAdminContext()).isAdmin) return null
  return nextTip(engine, (await resolveD1Binding()) as never)
}

/** The saved score, for people who can fix part of it. */
async function loadHomeScore() {
  if (!canSeeScore(await getAdminContext())) return null
  return loadSiteScore()
}
