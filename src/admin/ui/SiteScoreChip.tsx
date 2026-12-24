'use client'

import React from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

/** The score in Home's top band. Links to the score page. */
export function SiteScoreChip({ score }: { score: number }) {
  const t = useAdminT()
  const label = `${t('siteScore.title')}: ${t('siteScore.outOf', { score })}`
  return (
    <AdminLink aria-label={label} className="eg-home__score" path="/site-score" prefetch={false} title={label}>
      <strong>{score}</strong>
      <span>{t('siteScore.title')}</span>
    </AdminLink>
  )
}
