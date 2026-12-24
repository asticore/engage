/**
 * What earns points and how many. The one table behind the awards, the "How you earn" list and the streak. Pure, safe in
 * the browser. Rules: docs/agent-reference.md section 7.
 */

import type { UiStringKey } from '@/features/uiStrings/keys'

/** The name shown for points is the `rewards.points` UI string. */
export type RewardRule = {
  points: number
  label: UiStringKey
  /** The most points a day from this action. */
  dailyCap?: number
  /** `true`: once ever per person. `'item'`: once ever per item. Otherwise once a day per item. */
  once?: true | 'item'
}

export const REWARD_ACTIONS = {
  'page.publish': { points: 20, label: 'rewards.action.pagePublish', once: 'item' },
  'post.publish': { points: 15, label: 'rewards.action.postPublish', once: 'item' },
  'product.add': { points: 10, label: 'rewards.action.productAdd', once: 'item' },
  'page.update': { points: 5, label: 'rewards.action.pageUpdate', dailyCap: 25 },
  'post.update': { points: 5, label: 'rewards.action.postUpdate', dailyCap: 25 },
  'automation.on': { points: 30, label: 'rewards.action.automationOn', dailyCap: 60, once: 'item' },
  'automation.run': { points: 1, label: 'rewards.action.automationRun', dailyCap: 10 },
  'comment.reply': { points: 5, label: 'rewards.action.commentReply', dailyCap: 50 },
  'review.answer': { points: 5, label: 'rewards.action.reviewAnswer', dailyCap: 50, once: 'item' },
  'seo.fix': { points: 5, label: 'rewards.action.seoFix', dailyCap: 50, once: 'item' },
  'alt.fix': { points: 5, label: 'rewards.action.altFix', dailyCap: 50, once: 'item' },
  'link.fix': { points: 10, label: 'rewards.action.linkFix', dailyCap: 50, once: 'item' },
  'content.bulk': { points: 20, label: 'rewards.action.contentBulk' },
  'sale.first': { points: 100, label: 'rewards.action.saleFirst', once: true },
  // Milestones: worth no points of their own, recorded so that each is celebrated once (./milestones.ts).
  'streak.reach': { points: 0, label: 'rewards.cheer.streak', once: 'item' },
  'stage.finish': { points: 0, label: 'rewards.cheer.stage', once: 'item' },
  'score.reach': { points: 0, label: 'rewards.cheer.score', once: 'item' },
  'goals.finish': { points: 0, label: 'goals.title', once: 'item' },
  // The reward chest (./chest.ts). Bonus points are set on the event itself.
  'chest.open': { points: 0, label: 'rewards.action.chest' },
  'level.reach': { points: 0, label: 'rewards.level.reached', once: 'item' },
} as const satisfies Record<string, RewardRule>

export type RewardAction = keyof typeof REWARD_ACTIONS

/** Things that happen without the person doing anything, or because of something already counted. They do not keep a streak alive. */
export const PASSIVE_ACTIONS: readonly RewardAction[] = ['automation.run', 'sale.first', 'streak.reach', 'stage.finish', 'score.reach', 'goals.finish', 'chest.open', 'level.reach']

export const ruleOf = (action: RewardAction): RewardRule => REWARD_ACTIONS[action]

export const isRewardAction = (value: string): value is RewardAction => Object.hasOwn(REWARD_ACTIONS, value)
