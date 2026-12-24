import type { ReactNode } from 'react'

import { areaForSlug } from '@/admin/adminArea'

import { AreaIcon } from './areaIcons'

/**
 * The solid colour band at the top of an admin hub: a large icon, the page heading (children), the hub's one key
 * number and its buttons. The colour comes from the area the screen belongs to (`data-area`, palette.css).
 *
 * It keeps the `settings-page__header` class so a screen embedded in a Settings tab still hides its own heading.
 */
export function AreaHeader({ slug, stat, actions, children }: {
  /** The screen's slug in the sidebar (navStructure.ts), which decides the area. */
  slug: string
  /** One number worth knowing, such as `12` "orders today". Left out while it is not known. */
  stat?: { value: number | string; label: string } | null
  actions?: ReactNode
  children: ReactNode
}) {
  const area = areaForSlug(slug)
  return (
    <div className="settings-page__header area-band" data-area={area}>
      <span className="area-band__icon">
        <AreaIcon name={area} size={34} />
      </span>
      <div className="area-band__text">{children}</div>
      {stat ? (
        <p className="area-band__stat">
          <strong>{stat.value}</strong> <span>{stat.label}</span>
        </p>
      ) : null}
      {actions ? <div className="area-band__actions">{actions}</div> : null}
    </div>
  )
}
