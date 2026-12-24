import type { ReactNode } from 'react'

import type { AdminArea } from '@/admin/adminArea'

/** One icon per admin area, plus the sidebar groups that share an area's colour but need their own icon. */
export type AreaIconName = AdminArea | 'courses' | 'tools' | 'other'

const PATHS: Record<AreaIconName, ReactNode> = {
  home: <path d="M3.5 11.5 12 4l8.5 7.5M6 9.8V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.8M10 20v-5h4v5" />,
  create: <path d="M4 20h4.2L19.5 8.7a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8V20ZM13.3 6.5l4.2 4.2" />,
  shop: <path d="M4 7.5h16l-1.3 11.2a1.5 1.5 0 0 1-1.5 1.3H6.8a1.5 1.5 0 0 1-1.5-1.3L4 7.5ZM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" />,
  people: <path d="M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.6 3.1-5.8 6.5-5.8s6.1 2.2 6.5 5.8M16 5a3.5 3.5 0 0 1 0 6.4M18.2 14.8c1.9.9 3.1 2.7 3.3 5.2" />,
  grow: <path d="M4 19.5h16M4.5 15.5l5-5.5 3.5 3.5 6.5-7.5M14.8 6h4.7v4.7" />,
  automate: <path d="M13 3 5 13.5h6L10.5 21 19 10h-6.2L13 3Z" />,
  system: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
  courses: <path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9ZM6.5 11.2v4.6c0 1.6 2.5 2.9 5.5 2.9s5.5-1.3 5.5-2.9v-4.6M21.5 9v5.5" />,
  tools: <path d="M4 9h16v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9ZM9 9V6.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6.5V9M4 13.5h16M9.5 12v3M14.5 12v3" />,
  other: <path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8A1.5 1.5 0 0 1 20.5 9.5V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17V7Z" />,
}

/** Drawn in currentColor. Decorative: the text next to it carries the meaning. */
export function AreaIcon({ name, size = 18 }: { name: AreaIconName; size?: number }) {
  return (
    <svg aria-hidden="true" fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width={size}>
      {PATHS[name]}
    </svg>
  )
}
