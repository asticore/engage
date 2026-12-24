/** Badges and milestones: what they are and when they are earned. Pure, safe in the browser. Storage: badgeStore.ts. */

import type { UiStringKey } from '@/features/uiStrings/keys'

export type BadgeRule = {
  /** How many are needed. The SEO badge has no fixed number: its goal is every item in the audit. */
  goal: number | null
  name: UiStringKey
  /** How to earn it. */
  hint: UiStringKey
  /** "7 of 10 posts". Left out when the goal is 1. */
  progress?: UiStringKey
  /** A colour in palette.css. Never coral: that one means an error. */
  colour: 'sky' | 'leaf' | 'sun' | 'flame' | 'berry' | 'navy'
  /** Site results (sales, visitors, SEO) and automations are only for admins, who can see those numbers. */
  adminOnly?: true
  /** Needs the shop to be on. */
  shop?: true
}

export const BADGES = {
  'first-page': { goal: 1, name: 'rewards.badge.firstPage', hint: 'rewards.badge.firstPageHint', colour: 'sky' },
  'posts-10': { goal: 10, name: 'rewards.badge.posts', hint: 'rewards.badge.postsHint', progress: 'rewards.badge.postsProgress', colour: 'berry' },
  'first-sale': { goal: 1, name: 'rewards.badge.firstSale', hint: 'rewards.badge.firstSaleHint', colour: 'leaf', adminOnly: true, shop: true },
  'orders-100': { goal: 100, name: 'rewards.badge.orders', hint: 'rewards.badge.ordersHint', progress: 'rewards.badge.ordersProgress', colour: 'sun', adminOnly: true, shop: true },
  'visitors-1000': { goal: 1000, name: 'rewards.badge.visitors', hint: 'rewards.badge.visitorsHint', progress: 'rewards.badge.visitorsProgress', colour: 'sky', adminOnly: true },
  'automations-5': { goal: 5, name: 'rewards.badge.automations', hint: 'rewards.badge.automationsHint', progress: 'rewards.badge.automationsProgress', colour: 'navy', adminOnly: true },
  'seo-perfect': { goal: null as number | null, name: 'rewards.badge.seo', hint: 'rewards.badge.seoHint', progress: 'rewards.badge.seoProgress', colour: 'leaf', adminOnly: true },
  'streak-52': { goal: 52, name: 'rewards.badge.year', hint: 'rewards.badge.yearHint', progress: 'rewards.badge.yearProgress', colour: 'flame' },
} as const satisfies Record<string, BadgeRule>

export type BadgeId = keyof typeof BADGES
export const BADGE_IDS = Object.keys(BADGES) as BadgeId[]
export const badgeRule = (id: BadgeId): BadgeRule => BADGES[id]

/** The action a badge is stored under in the reward events. Worth 0 points, and it never keeps a streak alive. */
export const badgeAction = (id: BadgeId): string => `badge.${id}`
export const BADGE_ACTIONS: readonly string[] = BADGE_IDS.map(badgeAction)

/** Different pages, posts and automations the person did real work on. */
export type WorkCounts = { pages: number; posts: number; automations: number }
/** Results of the whole site, noted when an admin's screen reads them anyway. */
export type SiteFacts = { visitors?: number; seoGood?: number; seoTotal?: number }

/** Left out: not known (yet). */
export type Measures = { counts: WorkCounts; weeks?: number; paidOrders?: number; facts?: SiteFacts }

export type Badge = {
  id: BadgeId
  /** The day it was earned, null while it is open. */
  earnedOn: string | null
  /** Null when there is no number to show yet. */
  value: number | null
  goal: number
}

export type Earned = Partial<Record<BadgeId, string>>

/** Every badge with how far it is. */
export function measureBadges(earned: Earned, m: Measures): Badge[] {
  const values: Record<BadgeId, number | undefined> = {
    'first-page': m.counts.pages,
    'posts-10': m.counts.posts,
    'first-sale': m.paidOrders,
    'orders-100': m.paidOrders,
    'visitors-1000': m.facts?.visitors,
    'automations-5': m.counts.automations,
    'seo-perfect': m.facts?.seoTotal ? m.facts.seoGood : undefined,
    'streak-52': m.weeks,
  }
  return BADGE_IDS.map((id) => ({ id, earnedOn: earned[id] ?? null, value: values[id] ?? null, goal: badgeRule(id).goal ?? m.facts?.seoTotal ?? 0 }))
}

/** Reached, but not stored as earned yet. */
export const newlyEarned = (badges: Badge[]): BadgeId[] => badges.filter((b) => !b.earnedOn && b.value !== null && b.goal > 0 && b.value >= b.goal).map((b) => b.id)

/** What this person gets to see. An earned badge always stays, also after their role changes or the shop is switched off. */
export const visibleBadges = (badges: Badge[], who: { admin: boolean; shop: boolean }): Badge[] =>
  badges.filter((b) => b.earnedOn || ((who.admin || !badgeRule(b.id).adminOnly) && (who.shop || !badgeRule(b.id).shop)))

/** The open badge that is closest to done; the first in the list when several are equal. */
export function nextBadge(badges: Badge[]): Badge | null {
  const share = (b: Badge): number => (b.value !== null && b.goal > 0 ? b.value / b.goal : 0)
  return badges.filter((b) => !b.earnedOn).reduce<Badge | null>((best, b) => (best && share(best) >= share(b) ? best : b), null)
}
