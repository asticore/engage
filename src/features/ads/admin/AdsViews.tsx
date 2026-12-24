import { AreaHeader } from '@/admin/ui/AreaHeader'
import { adminHref } from '@/features/security/adminPath'
import Link from 'next/link'
import { adminCollectionPath } from '@/admin/adminPaths'
import { ListSectionTabs } from '@/admin/views/ListSectionTabs'
import { SECTION_PANEL_ID, sectionTabId } from '@/admin/list/viewTabs'
import { getAdminRoot } from '@/features/security/settings'
import React from 'react'
import { redirect } from 'next/navigation'

import { getAdminContext, hasAdminPanelAccess, type AdminContext } from '@/admin/auth'

import { adsCspAdditions, buildAdsTxtLines, reservedSpace } from '../builders'
import { AdPlaceholder } from '../components/AdPlaceholder'
import { getAdsContext } from '../server'
import { readDaily, readReport } from '../stats'
import { parseRange } from '../track'

const th: React.CSSProperties = { textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid var(--theme-elevation-150)' }
const td: React.CSSProperties = { padding: '6px 10px', borderBottom: '1px solid var(--theme-elevation-100)' }

const guard = async () => {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))
  return context
}

/** Status, labelled placeholders at each unit's sizes, and the lines that will be added to ads.txt. */
async function OverviewPanel() {
  // Read through the visitor context, which is also what the live site uses.
  const ctx = await getAdsContext()
  const s = ctx.settings
  return (
    <div>
      {!s.enabled && <p>Ads is off. Turn it on under Site Settings &gt; Features. Nothing renders or loads while it is off.</p>}
      <p>Ads load only after a visitor grants marketing cookies. A certified CMP is needed for IAB TCF; without one only non-personalised ads are requested for GDPR visitors.</p>
      <h2>Ad units (preview, no real ads)</h2>
      {[...ctx.units.values()].map((u) => {
        const r = reservedSpace(u)
        return (
          <div key={u.key} style={{ marginBottom: 16 }}>
            <strong>{u.name}</strong> <code>{u.key}</code> {u.enabled ? '' : '(disabled)'}
            <AdPlaceholder label={`${u.name} (${u.network})`} detail={`Reserved: ${r.mobile}px mobile, ${r.tablet}px tablet, ${r.desktop}px desktop`} height={r.desktop} width={r.maxWidth || undefined} />
          </div>
        )
      })}
      {ctx.units.size === 0 && <p>No ad units yet.</p>}
      <h2>ads.txt lines added automatically</h2>
      <pre>{buildAdsTxtLines(s).join('\n') || 'None. Enable a network and enter its publisher or account id.'}</pre>
      <h2>Content-Security-Policy hosts added</h2>
      <pre>{JSON.stringify(adsCspAdditions(s), null, 2)}</pre>
    </div>
  )
}

/** Own viewable-impression counts by unit for a date range. Honest about what is and is not measured. */
async function ReportPanel({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  const { from, to } = parseRange(one(searchParams?.from), one(searchParams?.to))
  const [rows, daily] = await Promise.all([readReport(from, to), readDaily(from, to)])
  const total = rows.reduce((n, r) => n + r.impressions, 0)
  return (
    <div>
      <form method="get" style={{ display: 'flex', gap: 8, alignItems: 'end', marginBottom: 16 }}>
        <input type="hidden" name="tab" value="report" />
        <label>From <input type="date" name="from" defaultValue={from} /></label>
        <label>To <input type="date" name="to" defaultValue={to} /></label>
        <button type="submit">Show</button>
      </form>
      <p>
        These are our own counts of viewable impressions (at least half the slot in view for one second), measured in the browser after marketing consent. They are not the networks&apos; billing numbers and will be lower than theirs (ad blockers, declined consent).
        Clicks and revenue are not shown: clicks inside AdSense and Ad Manager ads are not visible to this site, so click-through rate appears only for units where clicks were actually recorded. Revenue is in your network dashboards.
      </p>
      <p><strong>{total.toLocaleString()}</strong> viewable impressions, {from} to {to}</p>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Unit</th><th style={th}>Viewable impressions</th><th style={th}>Clicks</th><th style={th}>CTR</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.unit}><td style={td}>{r.unit}</td><td style={td}>{r.impressions.toLocaleString()}</td><td style={td}>{r.clicks ? r.clicks.toLocaleString() : 'not tracked'}</td><td style={td}>{r.ctr === null ? 'n/a' : `${(r.ctr * 100).toFixed(2)}%`}</td></tr>
          ))}
          {rows.length === 0 && <tr><td style={td} colSpan={4}>No data in this range.</td></tr>}
        </tbody>
      </table>
      {daily.length > 0 && (
        <>
          <h2>By day</h2>
          <table style={{ borderCollapse: 'collapse' }}><tbody>{daily.map((d) => <tr key={d.day}><td style={td}>{d.day}</td><td style={td}>{d.impressions.toLocaleString()}</td></tr>)}</tbody></table>
        </>
      )}
    </div>
  )
}

type Row = Record<string, unknown> & { id: number | string }

const rowsOf = (docs: unknown[]): Row[] => docs as Row[]

/** Every ad unit, with a link to edit each one and a button to add one. Settings that apply to all ads are in Settings > Content and commerce. */
async function UnitsPanel({ context }: { context: AdminContext }) {
  const found = await context.engine.find({ collection: 'ad-units', depth: 0, limit: 200, sort: 'name', user: context.user }).catch(() => ({ docs: [] as unknown[] }))
  const rows = rowsOf(found.docs)
  const canCreate = context.isAdmin || context.can('ad-units', 'create')
  return (
    <div>
      <p>A slot an ad can fill. Place units on pages with Placements or the Ad element. Nothing loads until the visitor accepts marketing cookies.</p>
      {canCreate && <p><Link className="btn btn--primary" href={`${adminCollectionPath('ad-units')}/create`}>New ad unit</Link></p>}
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Name</th><th style={th}>Key</th><th style={th}>Network</th><th style={th}>Status</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={td}><Link href={`${adminCollectionPath('ad-units')}/${r.id}`}>{String(r.name ?? r.key ?? r.id)}</Link></td>
              <td style={td}><code>{String(r.key ?? '')}</code></td>
              <td style={td}>{r.network === 'adsense' ? 'Google AdSense' : 'Google Ad Manager'}</td>
              <td style={td}>{r.enabled === false ? 'Off' : 'On'}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td style={td} colSpan={4}>No ad units yet.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

const MODE_LABELS: Record<string, string> = {
  manual: 'Manual (Ad element only)',
  'after-paragraph': 'After paragraph in rich text',
  sidebar: 'Sidebar',
  'in-feed': 'In-feed',
  header: 'Site header',
  footer: 'Site footer',
}

/** Every placement: where a unit shows on the site. */
async function PlacementsPanel({ context }: { context: AdminContext }) {
  const found = await context.engine.find({ collection: 'ad-placements', depth: 1, limit: 200, sort: 'name', user: context.user }).catch(() => ({ docs: [] as unknown[] }))
  const rows = rowsOf(found.docs)
  const canCreate = context.isAdmin || context.can('ad-placements', 'create')
  const unitName = (value: unknown) => (value && typeof value === 'object' ? String((value as { name?: unknown }).name ?? '') : '')
  return (
    <div>
      <p>Where a unit shows on the site: after a paragraph, in the sidebar, in a feed, in the header or footer, or by hand with the Ad element.</p>
      {canCreate && <p><Link className="btn btn--primary" href={`${adminCollectionPath('ad-placements')}/create`}>New placement</Link></p>}
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Name</th><th style={th}>Key</th><th style={th}>Unit</th><th style={th}>Where</th><th style={th}>Status</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={td}><Link href={`${adminCollectionPath('ad-placements')}/${r.id}`}>{String(r.name ?? r.key ?? r.id)}</Link></td>
              <td style={td}><code>{String(r.key ?? '')}</code></td>
              <td style={td}>{unitName(r.unit)}</td>
              <td style={td}>{MODE_LABELS[String(r.mode)] ?? String(r.mode ?? '')}</td>
              <td style={td}>{r.enabled === false ? 'Off' : 'On'}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td style={td} colSpan={5}>No placements yet.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

const MONETIZE_TABS = [
  { key: 'overview', label: 'Overview', collection: 'ad-units', deniedReason: 'Your role cannot read ad units. Ask an administrator to give your role Read on Ad units.' },
  { key: 'units', label: 'Ad units', collection: 'ad-units', deniedReason: 'Your role cannot read ad units. Ask an administrator to give your role Read on Ad units.' },
  { key: 'placements', label: 'Placements', collection: 'ad-placements', deniedReason: 'Your role cannot read ad placements. Ask an administrator to give your role Read on Ad placements.' },
  { key: 'report', label: 'Report', collection: 'ad-reports', deniedReason: 'Your role cannot read the ads report. Ask an administrator to give your role Read on Ad reports.' },
] as const

/**
 * Monetize: one page with a tab for each Ads screen (overview, units, placements, report). The selected tab is
 * `?tab=<key>`; the first one is the default. A tab the signed-in role may not open is shown disabled, with its reason.
 */
export async function MonetizeView({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> } = {}) {
  const context = await guard()
  const can = (collection: string) => context.isAdmin || context.can(collection as never, 'read')
  const tabs = MONETIZE_TABS.map((tab, index) => ({ key: tab.key, label: tab.label, allowed: can(tab.collection), primary: index === 0, deniedReason: tab.deniedReason }))
  if (!tabs.some((tab) => tab.allowed)) return <p>You do not have access to Monetize.</p>
  const requested = Array.isArray(searchParams?.tab) ? searchParams?.tab[0] : searchParams?.tab
  const wanted = tabs.find((tab) => tab.key === requested)
  const active = wanted ?? tabs[0]
  let panel: React.ReactNode
  if (!active.allowed) panel = <p className="lst-denied" role="status">{active.deniedReason}</p>
  else if (active.key === 'units') panel = <UnitsPanel context={context} />
  else if (active.key === 'placements') panel = <PlacementsPanel context={context} />
  else if (active.key === 'report') panel = <ReportPanel searchParams={searchParams} />
  else panel = <OverviewPanel />
  return (
    <div className="list-view" style={{ padding: 24, maxWidth: 960 }}>
      <AreaHeader slug="monetize"><h1>Monetize</h1></AreaHeader>
      <ListSectionTabs activeKey={active.key} label="Monetize sections" tabs={tabs} />
      <div key={active.key} aria-labelledby={sectionTabId(active.key)} className="lst-panel ac-enter" id={SECTION_PANEL_ID} role="tabpanel">
        {panel}
      </div>
    </div>
  )
}
