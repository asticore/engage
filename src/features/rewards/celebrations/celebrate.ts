/**
 * The light half of the celebrations: the event and the decision to show one. The admin loads only this and
 * CelebrationHost; the drawings, captions and styles arrive when a celebration fires.
 *
 * Fire it after the server has confirmed an award and the shared rewards gate is on for this person. There is
 * no switch of its own here (agent-reference section 7).
 */
export const CELEBRATE_EVENT = 'engage:celebrate'

/** Small actions show about 1 time in 3, so a celebration stays a surprise. Milestones always show. */
export const SMALL_ACTION_CHANCE = 1 / 3

export type Celebration = {
  /** What was done, as the points code names it. An unknown action gets a general caption. */
  action: string
  milestone?: boolean
  /** How many so far, for captions such as "publish 10 posts". */
  count?: number
}

export function celebrate(detail: Celebration): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<Celebration>(CELEBRATE_EVENT, { detail }))
}

/** `busy` is true while a card is on screen: a small action never interrupts it, a milestone replaces it. */
export function shouldCelebrate(detail: Celebration | null | undefined, busy = false, random: () => number = Math.random): boolean {
  if (!detail || typeof detail.action !== 'string') return false
  if (detail.milestone) return true
  return !busy && random() < SMALL_ACTION_CHANCE
}
