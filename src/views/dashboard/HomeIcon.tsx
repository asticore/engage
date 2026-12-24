import React from 'react'

const PATHS = {
  plus: 'M8 3.5v9M3.5 8h9',
  flag: 'M4 14V2.5M4 3h8l-2 2.75L12 8.5H4',
  up: 'M8 12.5v-9M4 7.5l4-4 4 4',
  down: 'M8 3.5v9M4 8.5l4 4 4-4',
  pages: 'M4 1.5h5l3 3v10H4zM9 1.5v3h3M6 8h4M6 11h4',
  posts: 'M3 13l.6-2.8L10.8 3a1.2 1.2 0 0 1 1.7 0l.5.5a1.2 1.2 0 0 1 0 1.7l-7.2 7.2zM9.5 4.3l2.2 2.2',
  products: 'M2.5 4.8 8 2l5.5 2.8v6.4L8 14l-5.5-2.8zM2.5 4.8 8 7.6l5.5-2.8M8 7.6V14',
  orders: 'M2.5 5h11l-.9 8.5H3.4zM5.5 7V4.5a2.5 2.5 0 0 1 5 0V7',
  events: 'M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3',
  media: 'M2.5 3h11v10h-11zM2.5 11l3.2-3.2 2.4 2.4 2-2 3.4 3.4M10.5 5.8h.01',
} as const

export type HomeIconName = keyof typeof PATHS

export const isHomeIcon = (name: string): name is HomeIconName => name in PATHS

/** One small line icon. Decorative: the text next to it always says the same. */
export const HomeIcon: React.FC<{ name: HomeIconName }> = ({ name }) => (
  <svg aria-hidden="true" className="eg-home__icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" viewBox="0 0 16 16">
    <path d={PATHS[name]} />
  </svg>
)
