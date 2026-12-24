/** The recipe gallery on Settings > Automations: ready-made automations, each with an on/off switch. Pure. */

import { blankStep, type AutomationInput, type AutomationStep, type AutomationTrigger, type EventTrigger, type SiteCheck } from './model'

export const RECIPE_GROUPS = ['Sell more', 'Save time', 'Stay safe', 'Grow'] as const
export type RecipeGroup = (typeof RECIPE_GROUPS)[number]

type Base = { key: string; group: RecipeGroup; title: string; text: string }
/** `flow` becomes an ordinary automation when switched on. `shop` is a switch in the shop's own settings. */
export type Recipe = Base & ({ kind: 'flow'; build: (me: number) => AutomationInput } | { kind: 'shop' })

type Every = 'day' | 'week' | 'month'
const timer = (every: Every): AutomationTrigger => ({ kind: 'schedule', every, weekday: 1, day: 1, time: '09:00' })
const on = (event: EventTrigger['event'], collection: EventTrigger['collection'] = ''): AutomationTrigger => ({ kind: 'event', event, collection })
const task = (title: string, me: number, dueDays = 1): AutomationStep => ({ type: 'create_task', title, description: '', assigneeId: me, dueDays })
const email = (to: 'person' | 'customer' | 'member', subject: string, body: string, me: number): AutomationStep => ({ type: 'send_email', to, personId: to === 'person' ? me : null, customTo: '', subject, body })

const flow = (key: string, group: RecipeGroup, title: string, text: string, trigger: AutomationTrigger, steps: (me: number) => AutomationStep[]): Recipe => ({
  key,
  group,
  title,
  text,
  kind: 'flow',
  build: (me) => ({ name: title, enabled: true, trigger, steps: steps(me) }),
})
const check = (key: string, group: RecipeGroup, title: string, text: string, every: Every, name: SiteCheck): Recipe => flow(key, group, title, text, timer(every), () => [{ type: 'site_check', check: name }])

export const RECIPES: Recipe[] = [
  { key: 'abandoned-cart', group: 'Sell more', kind: 'shop', title: 'Abandoned cart emails', text: 'Reminds shoppers who left something in their cart.' },
  { key: 'back-in-stock', group: 'Sell more', kind: 'shop', title: 'Back-in-stock emails', text: 'Shoppers can ask to hear when a product is back, and get an email when it is.' },
  flow('order-thanks', 'Sell more', 'Thank every customer', 'Emails a thank you after each paid order.', on('order.paid'), (me) => [email('customer', 'Thank you for your order', 'Thank you for order {{order_id}} from {{site_name}}. We will be in touch when it is on its way.', me)]),
  flow('order-task', 'Sell more', 'Pack new orders', 'Puts a task on your list for each paid order.', on('order.paid'), (me) => [task('Pack and send order {{order_id}}', me)]),
  flow('booking-task', 'Sell more', 'Get ready for bookings', 'Puts a task on your list for each new booking.', on('booking.made'), (me) => [task('Get ready for booking {{booking_id}}', me)]),
  flow('form-follow-up', 'Sell more', 'Follow up every form', 'Creates a task to reply whenever a form is submitted.', on('form.submitted'), (me) => [task('Reply to {{form_title}} entry {{submission_id}}', me)]),

  flow('weekly-article', 'Save time', 'Weekly blog article, checked by a person', 'AI writes a draft every Monday, and approving it puts it live.', timer('week'), (me) => [{ ...blankStep('write_post'), type: 'write_post', topics: ['A helpful tip for our customers'] } as AutomationStep, { type: 'request_approval', approverId: me, note: 'New article ready to check.' }]),
  check('content-report', 'Save time', 'Weekly content report', 'Every Monday: what was published and changed in the last week.', 'week', 'content_report'),
  check('alt-text', 'Save time', 'Describe new pictures', 'AI writes missing picture descriptions, up to 10 a day. Needs an AI key.', 'day', 'alt_text'),
  check('draft-copy', 'Save time', 'Draft missing descriptions', 'AI writes missing search descriptions and product summaries, up to 10 a day. Needs an AI key. Read them over afterwards.', 'day', 'draft_copy'),
  flow('new-draft-approval', 'Save time', 'Send every new post for approval', 'As soon as a post is created as a draft, you get a task to check it.', on('content.created', 'posts'), (me) => [{ type: 'request_approval', approverId: me, note: '' }]),
  flow('monthly-check', 'Save time', 'Monthly site check', 'Reminds you to check forms, prices and contact details.', timer('month'), (me) => [task('Check the site: forms, prices and contact details', me, 3)]),

  check('backup-check', 'Stay safe', 'Backup check', 'Tells you when there has been no good backup for a week.', 'day', 'backup'),
  check('failed-signins', 'Stay safe', 'Failed sign-in alert', 'Tells you when many sign-ins fail in one day.', 'day', 'failed_signins'),
  check('broken-links', 'Stay safe', 'Broken link report', 'Lists broken links found by the latest SEO site audit.', 'week', 'broken_links'),
  check('seo-titles', 'Stay safe', 'Missing search titles', 'Lists published pages with no title for search engines.', 'week', 'seo_titles'),

  flow('welcome-member', 'Grow', 'Welcome new members', 'Emails a welcome to everyone who signs up.', on('user.registered'), (me) => [email('member', 'Welcome to {{site_name}}', 'Your account is ready. Reply to this email if you have any questions.', me)]),
  flow('signup-notice', 'Grow', 'Tell me about sign-ups', 'Emails you when someone signs up.', on('user.registered'), (me) => [email('person', 'New sign-up on {{site_name}}', 'Someone signed up on {{date}}.', me)]),
  flow('share-post', 'Grow', 'Share every new post', 'A task to post each published article on your social accounts.', on('content.published', 'posts'), (me) => [task('Share "{{title}}" on social media', me)]),
  flow('publish-notice', 'Grow', 'Tell me what goes live', 'Emails you when content is published.', on('content.published'), (me) => [email('person', 'Published: {{title}}', '"{{title}}" is now live. {{link}}', me)]),
  check('stale-content', 'Grow', 'Refresh old pages', 'Once a month: pages not updated for six months.', 'month', 'stale_content'),
]
