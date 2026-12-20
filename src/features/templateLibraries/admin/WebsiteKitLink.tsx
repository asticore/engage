'use client'

import React from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { templateButtonClass } from '@/features/siteTemplates/admin/NewTemplate'

/** Link on the Theme styles page that opens the example library, where full websites can be previewed and built. */
export const WebsiteKitLink: React.FC = () => {
  const t = useAdminT()
  const adminHref = useAdminHref()
  return (
    <p>
      <a className={templateButtonClass} href={adminHref('/templates?view=library')}>
        {t('websiteKit.open')}
      </a>
    </p>
  )
}
