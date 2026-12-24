import type { Celebration } from './celebrate'
import type { MascotPose } from './poses'

/**
 * Meme captions, top line and bottom line. Friendly only: nothing about losing, being late or falling behind.
 * `{name}` is the mascot, `{count}` the number so far; a caption with `{count}` is used only when it is known.
 * `milestone` captions show for milestones only.
 */
export type Caption = { pose: MascotPose; top: string; bottom: string; milestone?: boolean }

export type Moment = 'publish' | 'product' | 'automation' | 'fixed' | 'score' | 'reply' | 'campaign' | 'sale' | 'level' | 'general'

export const CAPTIONS: Record<Moment, readonly Caption[]> = {
  publish: [
    { pose: 'deal-with-it', top: 'One does not simply...', bottom: 'publish {count} posts. You just did.', milestone: true },
    { pose: 'rocket', top: 'Page is live', bottom: 'Houston, we have content' },
    { pose: 'chefs-kiss', top: 'That page?', bottom: 'Perfectly seasoned' },
    { pose: 'dancing', top: 'You hit publish', bottom: '{name} hit the dance floor' },
    { pose: 'mind-blown', top: 'You wrote that?', bottom: 'With human hands?' },
  ],
  product: [
    { pose: 'chefs-kiss', top: 'New product', bottom: 'Fresh out of the oven' },
    { pose: 'party-hat', top: 'The shelf was lonely', bottom: 'Not any more' },
    { pose: 'deal-with-it', top: 'New item in the shop', bottom: 'Shoppers, form a line' },
  ],
  automation: [
    { pose: 'deal-with-it', top: 'Automation on', bottom: 'Robot does the boring part now' },
    { pose: 'dancing', top: 'Work is getting done', bottom: 'And you are just sitting there' },
    { pose: 'mind-blown', top: 'It runs', bottom: 'By itself?!' },
  ],
  fixed: [
    { pose: 'all-fine', top: 'Everything is fine', bottom: 'Because you fixed it' },
    { pose: 'all-fine', top: 'The robot tripped', bottom: 'You put it back on its feet' },
  ],
  score: [
    { pose: 'flexing', top: 'Site score {count}', bottom: 'Look at you' },
    { pose: 'flexing', top: 'Do you even optimise?', bottom: 'Yes. Yes, you do.' },
    { pose: 'chefs-kiss', top: 'Search engines', bottom: 'Can smell the quality' },
  ],
  reply: [
    { pose: 'happy-tears', top: 'You wrote back', bottom: '{name} is not crying. You are crying.' },
    { pose: 'dancing', top: 'Reply sent', bottom: 'Somebody just smiled' },
  ],
  campaign: [
    { pose: 'rocket', top: 'Campaign sent', bottom: 'Inboxes, brace yourselves' },
    { pose: 'deal-with-it', top: 'You have mail', bottom: 'Well, they do now' },
  ],
  sale: [
    { pose: 'happy-tears', top: 'Somebody bought it', bottom: 'With real money!' },
    { pose: 'party-hat', top: 'Ka-ching', bottom: '{name} heard that from the garden' },
    { pose: 'party-hat', top: '{count} orders', bottom: 'Who let the sales out?', milestone: true },
  ],
  level: [
    { pose: 'rocket', top: 'Level up', bottom: 'Next stop: the moon', milestone: true },
    { pose: 'party-hat', top: 'New level', bottom: '{name} brought the hat', milestone: true },
    { pose: 'mind-blown', top: 'Level up', bottom: 'Is there anything you can not do?', milestone: true },
  ],
  general: [
    { pose: 'party-hat', top: 'You did the thing', bottom: 'The thing is done' },
    { pose: 'flexing', top: 'Small step for you', bottom: 'Big step for your site' },
    { pose: 'dancing', top: 'Good human', bottom: '{name} approves' },
    { pose: 'happy-tears', top: 'So proud', bottom: 'Tail will not stop wagging' },
  ],
}

/** First match wins, so "automation.fixed" is a fix and "review.reply" a reply. */
const MOMENT_WORDS: readonly [Moment, RegExp][] = [
  ['level', /level/],
  ['fixed', /automation.*fix|fix.*automation/],
  ['automation', /automation|workflow|recipe/],
  ['reply', /reply|replied|answer|review|comment/],
  ['sale', /sale|order/],
  ['product', /product/],
  ['campaign', /campaign|newsletter/],
  ['score', /score|seo|audit/],
  ['publish', /publish|page|post/],
]

export function momentForAction(action: string): Moment {
  const name = action.toLowerCase()
  return MOMENT_WORDS.find(([, words]) => words.test(name))?.[0] ?? 'general'
}

/** Picks a caption that fits, avoiding the one shown last. */
export function pickCaption({ action, milestone, count }: Celebration, last: Caption | null = null, random: () => number = Math.random): Caption {
  const usable = CAPTIONS[momentForAction(action)].filter(
    (c) => (milestone || !c.milestone) && (count !== undefined || !`${c.top}${c.bottom}`.includes('{count}')),
  )
  const pool = usable.length ? usable : CAPTIONS.general
  const fresh = pool.filter((c) => c !== last)
  const from = fresh.length ? fresh : pool
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))]!
}

export function fillCaption(text: string, values: { name: string; count?: number }): string {
  return text.replaceAll('{name}', values.name).replaceAll('{count}', String(values.count ?? ''))
}
