import type { ReactNode } from 'react'

import { PortalLook } from '@/features/themeStyles/PortalLook'

/** Portal pages carry the portal's own look on top of the website theme. */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PortalLook />
      {children}
    </>
  )
}
