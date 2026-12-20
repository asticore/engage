'use client'

import React from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'

/**
 * "or" and a button that opens the example library (Templates hub, Library tab), where a whole example website can be
 * previewed page by page and built with its colour scheme. Sits under the "Start from" choice of the theme builder.
 */
export const WebsiteKitLink: React.FC<{ className?: string }> = ({ className = 'ts-btn' }) => {
  const t = useAdminT()
  const adminHref = useAdminHref()
  return (
    <div className="ts-or" data-testid="website-kit-link">
      <span className="ts-or__word">{t('websiteKit.or')}</span>
      <a className={className} href={adminHref('/templates?view=library')}>
        {t('websiteKit.insertExamples')}
      </a>
    </div>
  )
}
