import { getElementDef } from '@/lib/elements/registry'
import { paragraph } from '@/lib/elements/wave26Defs'
import type { SectionNode } from '@/lib/sectionTree'

export type ExamplePresetCard = { id: string; label: string; description: string }

const el = (elementType: string, props: Record<string, unknown> = {}): SectionNode => ({
  blockType: 'element',
  elementType,
  props: { ...(getElementDef(elementType)?.defaultProps() || {}), ...props },
})

const one = (blocks: SectionNode[]): SectionNode => ({ blockType: 'section', columns: [{ width: 12 as const, blocks }] })

const cols = (widths: (4 | 3 | 6 | 12)[], groups: SectionNode[][]): SectionNode => ({
  blockType: 'section',
  columns: groups.map((blocks, i) => ({ width: widths[i], blocks })),
})

const iconCard = (icon: string, title: string, text: string): SectionNode =>
  el('card', { media: 'icon', icon, title, text, align: 'centre', shadow: 'md', hoverEffect: 'lift' })

type Preset = ExamplePresetCard & { build: () => SectionNode }

/** Ready-made sections built from existing elements; effects stay options on those elements. */
const PRESETS: Preset[] = [
  {
    id: 'number-box',
    label: 'Number box',
    description: 'A big counting number with a title under it.',
    build: () => one([el('counter', { number: 1200, suffix: '+', title: 'Happy customers', animate: true })]),
  },
  {
    id: 'ticket-card',
    label: 'Ticket and offer card',
    description: 'An offer card with a title, details and a claim button.',
    build: () =>
      one([
        el('card', { title: 'Spring offer', text: 'Save 20% on your first order. Use the code at checkout.', align: 'centre', hoverEffect: 'lift', shadow: 'md' }),
        el('button', { text: 'Claim offer', url: '/shop', variant: 'primary', align: 'center' }),
      ]),
  },
  {
    id: 'promo-box',
    label: 'Promo box',
    description: 'A highlighted box with a heading, a line of text and a button.',
    build: () =>
      one([
        el('heading', { text: 'Join today', tag: 'h2', align: 'center' }),
        el('text-editor', { align: 'center', content: paragraph('A short line that tells people why to act now.') }),
        el('button', { text: 'Get started', url: '/contact', variant: 'primary', align: 'center' }),
      ]),
  },
  {
    id: 'blog-sidebar',
    label: 'Blog sidebar',
    description: 'Categories as a list and tags as a cloud, for a blog page side column.',
    build: () =>
      one([
        el('heading', { text: 'Categories', tag: 'h3', align: 'left' }),
        el('taxonomy-list', { kind: 'categories', layout: 'list', showCount: true }),
        el('heading', { text: 'Tags', tag: 'h3', align: 'left' }),
        el('taxonomy-list', { kind: 'tags', layout: 'cloud', orderBy: 'count' }),
      ]),
  },
  {
    id: 'icon-label',
    label: 'Icon label',
    description: 'A small icon with a short label beside it.',
    build: () => one([el('card', { media: 'icon', icon: 'star', title: 'Label', text: '', layout: 'left', iconSize: 28, shadow: 'none', bgColour: 'transparent' })]),
  },
  {
    id: 'pricing-comparison',
    label: 'Pricing comparison',
    description: 'A table comparing three plans, with a heading and a button.',
    build: () =>
      one([
        el('heading', { text: 'Choose your plan', tag: 'h2', align: 'center' }),
        el('table', {
          rows: 'Feature,Basic,Plus,Pro\nPrice per month,$9,$19,$39\nUsers,1,5,Unlimited\nStorage,5 GB,50 GB,500 GB\nSupport,Email,Email and chat,Priority',
          headerRow: true, striped: true, hover: true, caption: 'Plan comparison', o_table_stack: true,
        }),
        el('button', { text: 'Start now', url: '/contact', variant: 'primary', align: 'center' }),
      ]),
  },
  {
    id: 'schedule',
    label: 'Schedule',
    description: 'A timetable of times and sessions that stacks on phones.',
    build: () =>
      one([
        el('heading', { text: 'Weekly schedule', tag: 'h2', align: 'left' }),
        el('table', {
          rows: 'Time,Monday,Wednesday,Friday\n9:00,Welcome,Workshop,Review\n11:00,Talk,Practice,Talk\n14:00,Group work,Q and A,Social',
          headerRow: true, striped: true, caption: 'Weekly schedule', o_table_stack: true,
        }),
      ]),
  },
  {
    id: 'leaderboard',
    label: 'Leaderboard',
    description: 'A bar chart of top scores with the ranked table beside it.',
    build: () =>
      cols([6, 6], [
        [el('chart', { chartType: 'chart-bar', title: 'Top scores', data: 'Name,Score\nAva,980\nBen,870\nCleo,760\nDev,640\nEli,520' })],
        [el('table', { rows: 'Rank,Name,Score\n1,Ava,980\n2,Ben,870\n3,Cleo,760\n4,Dev,640\n5,Eli,520', headerRow: true, striped: true, caption: 'Leaderboard', o_table_stack: true })],
      ]),
  },
  {
    id: 'team',
    label: 'Team',
    description: 'Three cards for people, each with a name, role and short line.',
    build: () =>
      cols([4, 4, 4], [
        [el('card', { media: 'icon', icon: 'user', title: 'Alex Morgan', text: 'Founder. Keeps the lights on.', align: 'centre', shadow: 'md' })],
        [el('card', { media: 'icon', icon: 'user', title: 'Sam Lee', text: 'Design. Makes things clear.', align: 'centre', shadow: 'md' })],
        [el('card', { media: 'icon', icon: 'user', title: 'Jo Rivera', text: 'Support. Answers fast.', align: 'centre', shadow: 'md' })],
      ]),
  },
  {
    id: 'faq',
    label: 'FAQ',
    description: 'A heading with questions that open to show answers.',
    build: () =>
      one([
        el('heading', { text: 'Frequently asked questions', tag: 'h2', align: 'center' }),
        el('accordion', {}),
      ]),
  },
  {
    id: 'feature-grid',
    label: 'Feature grid',
    description: 'Three cards with an icon, a title and a short line each.',
    build: () =>
      cols([4, 4, 4], [
        [iconCard('star', 'Simple', 'Easy to start and easy to keep going.')],
        [iconCard('heart', 'Friendly', 'Made for people, not for manuals.')],
        [iconCard('check', 'Reliable', 'Fast pages that stay up.')],
      ]),
  },
  {
    id: 'testimonials',
    label: 'Testimonials',
    description: 'Three cards with a short customer quote and a name.',
    build: () =>
      cols([4, 4, 4], [
        [el('card', { title: 'Priya S.', text: 'Set up in an afternoon. Our customers love it.', align: 'left', shadow: 'md' })],
        [el('card', { title: 'Marcus T.', text: 'Clear, quick and no fuss. Highly recommend.', align: 'left', shadow: 'md' })],
        [el('card', { title: 'Lena K.', text: 'Support answered the same day.', align: 'left', shadow: 'md' })],
      ]),
  },
  {
    id: 'stats-row',
    label: 'Stats row',
    description: 'Four counting numbers in a row.',
    build: () =>
      cols([3, 3, 3, 3], [
        [el('counter', { number: 1200, suffix: '+', title: 'Customers', animate: true })],
        [el('counter', { number: 48, suffix: '', title: 'Countries', animate: true })],
        [el('counter', { number: 99, suffix: '%', title: 'Happy', animate: true })],
        [el('counter', { number: 24, suffix: '/7', title: 'Support', animate: true })],
      ]),
  },
]

export function examplePresetCards(): ExamplePresetCard[] {
  return PRESETS.map(({ id, label, description }) => ({ id, label, description }))
}

export function filterExamplePresetCards(cards: ExamplePresetCard[], query: string): ExamplePresetCard[] {
  const needle = query.trim().toLowerCase()
  return cards.filter((c) => !needle || c.label.toLowerCase().includes(needle) || c.description.toLowerCase().includes(needle))
}

export function examplePresetNode(id: string): SectionNode | null {
  return PRESETS.find((p) => p.id === id)?.build() ?? null
}
