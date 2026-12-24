/**
 * Weekly goals: three small goals a week, picked from the gaps in the site score. Pure: no database.
 * Rules: docs/agent-reference.md section 7. Finished goals stay finished, and a missed week costs nothing.
 */

import type { ScorePart, SiteScore } from '@/features/siteScore/model'
import type { UiStringKey } from '@/features/uiStrings/keys'

import type { RewardAction } from './rewardActions'

/** The last three only fill up a week in which the score has fewer than three gaps this person can close. */
export type GoalKey = ScorePart | 'post' | 'page' | 'update'

export type GoalRule = {
  label: UiStringKey
  /** How many to do in a week. Fewer when fewer are open. */
  target: number
  /** The person's own actions that count. None: only a smaller gap in the score counts. */
  actions: readonly RewardAction[]
  /** Who can do it: an admin, or anyone with this right on a collection. */
  needs: 'admin' | readonly [collection: string, action: 'create' | 'update']
}

export const GOAL_RULES: Record<GoalKey, GoalRule> = {
  alt: { label: 'goals.alt', target: 5, actions: ['alt.fix'], needs: ['media', 'update'] },
  seo: { label: 'goals.seo', target: 3, actions: ['seo.fix'], needs: ['pages', 'update'] },
  links: { label: 'goals.links', target: 2, actions: ['link.fix'], needs: 'admin' },
  freshness: { label: 'goals.freshness', target: 2, actions: ['page.update'], needs: ['pages', 'update'] },
  automations: { label: 'goals.automations', target: 1, actions: ['automation.on'], needs: 'admin' },
  security: { label: 'goals.security', target: 1, actions: [], needs: 'admin' },
  health: { label: 'goals.health', target: 1, actions: [], needs: 'admin' },
  speed: { label: 'goals.speed', target: 1, actions: [], needs: 'admin' },
  post: { label: 'goals.post', target: 1, actions: ['post.publish'], needs: ['posts', 'create'] },
  update: { label: 'goals.update', target: 1, actions: ['page.update', 'post.update'], needs: ['pages', 'update'] },
  page: { label: 'goals.page', target: 1, actions: ['page.publish'], needs: ['pages', 'create'] },
}

const FILLERS: readonly { key: GoalKey; path: string }[] = [
  { key: 'post', path: '/collections/posts/create' },
  { key: 'update', path: '/collections/pages' },
  { key: 'page', path: '/collections/pages/create' },
]

export const GOAL_KEYS = Object.keys(GOAL_RULES) as GoalKey[]
export const isGoalKey = (value: unknown): value is GoalKey => typeof value === 'string' && Object.hasOwn(GOAL_RULES, value)

export const GOALS_A_WEEK = 3

/** `open` is the size of the gap when the goal was picked, null for goals that are not from the score. */
export type SavedGoal = { key: GoalKey; path: string; target: number; open: number | null; done: number }
/** `after` is the person's newest reward event when the goals were picked: only later work counts. */
export type GoalWeek = { week: string; after: number; goals: SavedGoal[] }

export type Can = (collection: string, action: 'create' | 'update') => boolean

export const isFinished = (goal: SavedGoal): boolean => goal.done >= goal.target

/** `offered` holds the goals whose automation is switched on. Left out: all of them. */
export type Who = { isAdmin: boolean; can: Can; offered?: ReadonlySet<GoalKey> }

/** Largest loss first. A goal left open last week goes behind the others, so nobody gets the same one forever. */
export function pickGoals(score: SiteScore | null, who: Who, last: GoalWeek | null): SavedGoal[] {
  const allowed = ({ key }: { key: GoalKey }): boolean => {
    if (who.offered && !who.offered.has(key)) return false
    const { needs } = GOAL_RULES[key]
    return needs === 'admin' ? who.isAdmin : who.can(needs[0], needs[1])
  }
  const leftOpen = new Set((last?.goals ?? []).filter((goal) => !isFinished(goal)).map((goal) => goal.key))
  const gaps = (score?.gaps ?? []).filter((gap) => gap.count > 0 && allowed(gap))
  const fromScore: SavedGoal[] = [...gaps.filter((gap) => !leftOpen.has(gap.key)), ...gaps.filter((gap) => leftOpen.has(gap.key))]
    .slice(0, GOALS_A_WEEK)
    .map(({ key, path, count }) => ({ key, path, target: Math.min(GOAL_RULES[key].target, count), open: count, done: 0 }))
  const fillers = FILLERS.filter((filler) => allowed(filler) && !(filler.key === 'update' && fromScore.some((goal) => goal.key === 'freshness')))
  return [...fromScore, ...fillers.map(({ key, path }) => ({ key, path, target: GOAL_RULES[key].target, open: null as number | null, done: 0 }))].slice(0, GOALS_A_WEEK)
}

/**
 * Progress is the larger of the person's own actions and how much the gap has shrunk, so a batch of alt texts or a fix
 * made elsewhere counts too. It never goes down. Returns the same object when nothing changed.
 */
export function updateGoals(saved: GoalWeek, actions: ReadonlyMap<string, number>, score: SiteScore | null): GoalWeek {
  let changed = false
  const goals = saved.goals.map((goal) => {
    const own = GOAL_RULES[goal.key].actions.reduce((sum, action) => sum + (actions.get(action) ?? 0), 0)
    // Only a part that was looked at counts: all good, or a gap with items left (0 items means never checked).
    const left = score?.good.includes(goal.key as ScorePart) ? 0 : score?.gaps.find((gap) => gap.key === goal.key)?.count || null
    const closed = goal.open !== null && left !== null ? goal.open - left : 0
    const done = Math.min(goal.target, Math.max(goal.done, own, closed))
    if (done === goal.done) return goal
    changed = true
    return { ...goal, done }
  })
  return changed ? { ...saved, goals } : saved
}

/** The saved week, or null when there is none or it cannot be used. */
export function parseGoalWeek(text: string | null): GoalWeek | null {
  if (!text) return null
  try {
    const value = JSON.parse(text) as GoalWeek
    const usable = typeof value.week === 'string' && Number.isInteger(value.after) && Array.isArray(value.goals) && value.goals.every((goal) => Object.hasOwn(GOAL_RULES, goal.key))
    return usable ? value : null
  } catch {
    return null
  }
}
