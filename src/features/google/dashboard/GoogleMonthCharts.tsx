'use client'

import React from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { AdminBarChart, type AdminBarDatum } from '@/admin/charts/AdminBarChart'
import type { MonthData } from './types'
import { useWidget } from './useWidget'

/**
 * The home page charts for the last 30 days: website visits (page views) and the average time on a page. The
 * numbers come from Google Analytics, so before Google is connected the card says how to connect it.
 */

const box = 'rounded-[4px] border border-[var(--theme-elevation-150)] bg-[var(--ac-surface)] p-[calc(var(--base)*0.9)]'
const heading = 'm-0 mb-[calc(var(--base)*0.5)] text-[calc(var(--base)*0.8)] font-semibold text-[var(--theme-elevation-800)]'

/** 75 seconds becomes "1m 15s"; under a minute stays in seconds. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  if (total < 60) return `${total}s`
  return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s`
}

export function GoogleMonthCharts() {
  const loaded = useWidget<MonthData>('month')

  if (loaded.phase === 'loading') return <p className="m-0 text-[var(--theme-elevation-600)]">Loading website numbers from Google...</p>

  const result = loaded.result
  if (result.state === 'not-connected') {
    return (
      <p className="m-0 text-[var(--theme-elevation-600)]">
        Connect Google to see website visits and the average time on a page for the month. Open <AdminLink path="/google-connection">Google connection</AdminLink>.
      </p>
    )
  }
  if (result.state === 'not-set-up' || result.state === 'error') {
    return <p className="m-0 text-[var(--theme-elevation-600)]">{result.message}</p>
  }

  const { days, totals, range } = result.data
  const visits: AdminBarDatum[] = days.map((d) => ({ key: d.day, value: d.views, label: d.day.slice(5), tip: `${d.day}: ${d.views.toLocaleString()} visits` }))
  const time: AdminBarDatum[] = days.map((d) => ({ key: d.day, value: d.avgSeconds, label: d.day.slice(5), tip: `${d.day}: ${formatDuration(d.avgSeconds)} on a page` }))

  return (
    <div className="grid grid-cols-1 gap-[calc(var(--base)*1)] md:grid-cols-2">
      <div className={box}>
        <h3 className={heading}>Website visits ({totals.views.toLocaleString()} page views, {range.from} to {range.to})</h3>
        <AdminBarChart
          ariaLabel="Website visits per day for the last 30 days"
          data={visits}
          emptyText="No visits recorded yet."
          allZeroText="No visits recorded in this period."
          formatTick={(tick) => String(Math.round(tick))}
        />
      </div>
      <div className={box}>
        <h3 className={heading}>Average time on page ({formatDuration(totals.avgSeconds)} for the month)</h3>
        <AdminBarChart
          ariaLabel="Average time on a page per day for the last 30 days"
          data={time}
          emptyText="No visits recorded yet."
          allZeroText="No time on page recorded in this period."
          formatTick={(tick) => formatDuration(tick)}
        />
      </div>
    </div>
  )
}

export default GoogleMonthCharts
