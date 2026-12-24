import type { ReactNode } from 'react'

import type { AreaIconName } from './areaIcons'
import { AreaIcon } from './areaIcons'
import './empty-state.css'

/**
 * What a list or hub shows when it has nothing in it: a small drawing in the area colour, one sentence and
 * one action. The colour comes from the nearest `data-area` (the admin shell sets it); `art` picks the icon
 * in the drawing. Safe on the server and the client.
 */
export function EmptyState({ art, title, hint, action }: {
  art: AreaIconName
  title: ReactNode
  hint?: ReactNode
  /** The one next step: a link (`<Link className="btn btn--primary">`) or a button. */
  action?: ReactNode
}) {
  return (
    <div className="empty-art">
      <svg aria-hidden="true" className="empty-art__scene" focusable="false" viewBox="0 0 160 112">
        <path className="empty-art__blob" d="M28 30C45 6 92 2 122 18s34 52 12 72-78 26-108 8S11 54 28 30Z" />
        <ellipse className="empty-art__shadow" cx="80" cy="99" rx="42" ry="5" />
        <rect className="empty-art__card" height="68" rx="14" width="68" x="46" y="24" />
        <path className="empty-art__spark" d="M130 20v14M123 27h14M24 70v10M19 75h10" />
        <circle className="empty-art__dot" cx="36" cy="22" r="4" />
      </svg>
      <span className="empty-art__icon">
        <AreaIcon name={art} size={34} />
      </span>
      <p className="empty-art__title">{title}</p>
      {hint ? <p className="empty-art__hint">{hint}</p> : null}
      {action ? <div className="empty-art__action">{action}</div> : null}
    </div>
  )
}
