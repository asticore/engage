import Link from 'next/link'
import React from 'react'

import { areaForSlug } from '@/admin/adminArea'
import { Sparkline } from '@/admin/charts/Sparkline'
import type { AdminUiServer } from '@/admin/i18n/serverUi'

import type { StatTile } from './dashboardData'
import { HomeIcon, isHomeIcon } from './HomeIcon'

type Change = { text: string; direction: 'up' | 'down' | null }

/** What changed, in words. A weekly tile compares two weeks; a total only says what was added, since deletions are not counted. */
export function describeChange(tile: Pick<StatTile, 'weekly' | 'trend'>, t: AdminUiServer['t'], locale: string): Change | null {
  if (!tile.trend) return null
  const { thisWeek, lastWeek } = tile.trend
  const number = (value: number) => value.toLocaleString(locale)
  if (!tile.weekly) {
    return thisWeek > 0
      ? { text: t('home.addedThisWeek', { count: number(thisWeek) }), direction: 'up' }
      : { text: t('home.noneAddedThisWeek'), direction: null }
  }
  if (thisWeek === lastWeek) return { text: t('home.sameAsLastWeek'), direction: null }
  return thisWeek > lastWeek
    ? { text: t('home.upOnLastWeek', { count: number(thisWeek - lastWeek) }), direction: 'up' }
    : { text: t('home.downOnLastWeek', { count: number(lastWeek - thisWeek) }), direction: 'down' }
}

/** One headline number: colour chip, figure, the last 7 days as a line, and the change in words. */
export const StatTileLink: React.FC<{ tile: StatTile; t: AdminUiServer['t']; locale: string }> = ({ tile, t, locale }) => {
  const change = describeChange(tile, t, locale)
  return (
    <Link className="eg-home__tile" data-area={areaForSlug(tile.slug)} href={tile.href}>
      <span className="eg-home__tile-head">
        <span className="eg-home__chip">
          <HomeIcon name={isHomeIcon(tile.slug) ? tile.slug : 'pages'} />
        </span>
        <span>{tile.weekly ? t('home.lastSevenDays', { label: tile.label }) : tile.label}</span>
      </span>
      <span className="eg-home__tile-body">
        <span className="eg-home__tile-count">{tile.count.toLocaleString(locale)}</span>
        {tile.trend && <Sparkline className="eg-home__spark" values={tile.trend.days} />}
      </span>
      {change && (
        <span className={`eg-home__change${change.direction === 'up' ? ' eg-home__change--up' : ''}`}>
          {change.direction && <HomeIcon name={change.direction} />}
          {change.text}
        </span>
      )}
    </Link>
  )
}
