import { AreaHeader } from '@/admin/ui/AreaHeader'
import Link from 'next/link'
import React from 'react'
import { redirect } from 'next/navigation'

import { adminCollectionPath } from '@/admin/adminPaths'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { SECTION_PANEL_ID, sectionTabId } from '@/admin/list/viewTabs'
import { GoogleDashboardClient } from '@/features/google/dashboard/GoogleDashboardClient'
import { AUDIT_COLLECTIONS, type AuditCollection } from '@/features/seo/audit'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { currentSiteStatus } from '@/features/site/visibility'
import { ListSectionTabs } from './ListSectionTabs'
import { SeoAuditClient } from './SeoAuditClient.nossr'

const th: React.CSSProperties = { textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid var(--theme-elevation-150)' }
const td: React.CSSProperties = { padding: '6px 10px', borderBottom: '1px solid var(--theme-elevation-100)' }

const REDIRECT_ROWS = 50

/** The tabs of the SEO screen, in order. The first is the default. */
const SEO_TABS = [
  { key: 'audit', label: 'Audit' },
  { key: 'google', label: 'Google' },
  { key: 'redirects', label: 'Redirects' },
  { key: 'settings', label: 'Settings' },
] as const

type RedirectRow = { id: string | number; fromPath?: string; toPath?: string; redirectType?: string | number; enabled?: boolean; hitCount?: number }

/**
 * SEO: one screen with a tab for each SEO tool (page audit, Google numbers, redirects, settings). The selected tab is
 * `?tab=<key>`. A tab the signed-in role may not open stays visible, marked unavailable, with its reason.
 */
export async function SeoView({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> } = {}) {
  const context = await getAdminContext()
  if (!hasAdminPanelAccess(context.user)) redirect(adminHref('/login', await getAdminRoot()))

  const can = context.can as unknown as (resource: string, action: string) => boolean
  const auditCollections: AuditCollection[] = AUDIT_COLLECTIONS.filter((collection) => context.isAdmin || can(collection, 'read'))
  const allowed: Record<string, { ok: boolean; reason: string }> = {
    audit: { ok: auditCollections.length > 0, reason: 'Your role cannot read any page type that the audit covers. Ask an administrator to give your role Read on pages, posts, products or events.' },
    google: { ok: context.isAdmin, reason: 'Only administrators can see the numbers from the connected Google account.' },
    redirects: { ok: context.isAdmin || can('redirects', 'read'), reason: 'Your role cannot read redirects. Ask an administrator to give your role Read on Redirects.' },
    settings: { ok: context.isAdmin, reason: 'Only administrators can change the SEO settings.' },
  }
  const tabs = SEO_TABS.map((tab, index) => ({ key: tab.key, label: tab.label, allowed: allowed[tab.key].ok, primary: index === 0, deniedReason: allowed[tab.key].reason }))
  if (!tabs.some((tab) => tab.allowed)) return <p>You do not have access to SEO.</p>

  const requested = Array.isArray(searchParams?.tab) ? searchParams?.tab[0] : searchParams?.tab
  const active = tabs.find((tab) => tab.key === requested) ?? tabs[0]

  let panel: React.ReactNode
  if (!active.allowed) {
    panel = <p className="lst-denied" role="status">{active.deniedReason}</p>
  } else if (active.key === 'google') {
    panel = (
      <div>
        <p>
          Search, visitors and earnings from the Google account you connected. Numbers are read from Google each time you open this tab and kept for five minutes. To connect or change the account, open{' '}
          <AdminLink path="/google-connection">Google connection</AdminLink>.
        </p>
        <GoogleDashboardClient />
      </div>
    )
  } else if (active.key === 'redirects') {
    const found = await context.engine
      .find({ collection: 'redirects', depth: 0, limit: REDIRECT_ROWS, sort: 'fromPath', user: context.user })
      .catch(() => ({ docs: [] as unknown[], totalDocs: 0 }))
    const rows = found.docs as RedirectRow[]
    const total = (found as { totalDocs?: number }).totalDocs ?? rows.length
    const base = adminCollectionPath('redirects')
    const canCreate = context.isAdmin || can('redirects', 'create')
    panel = (
      <div>
        <p>Send old addresses to new ones so links and search results keep working. The full list also has the not-found log, filters and CSV import.</p>
        <p>
          {canCreate && <Link className="btn btn--primary" href={`${base}/create`}>New redirect</Link>}{' '}
          <Link href={base}>Open the full redirects list{total > rows.length ? ` (${total})` : ''}</Link>
        </p>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead><tr><th style={th}>From</th><th style={th}>To</th><th style={th}>Type</th><th style={th}>Status</th><th style={th}>Hits</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td style={td}><Link href={`${base}/${row.id}`}><code>{row.fromPath}</code></Link></td>
                <td style={td}><code>{row.toPath}</code></td>
                <td style={td}>{String(row.redirectType ?? '')}</td>
                <td style={td}>{row.enabled === false ? 'Off' : 'On'}</td>
                <td style={td}>{row.hitCount ?? 0}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td style={td} colSpan={5}>No redirects yet.</td></tr>}
          </tbody>
        </table>
      </div>
    )
  } else if (active.key === 'settings') {
    panel = (
      <div>
        <p>Meta tags, schema, verification codes and SEO defaults are kept with the other marketing settings.</p>
        <p><AdminLink className="btn btn--primary" path="/settings/marketing#seo">Open SEO settings</AdminLink></p>
      </div>
    )
  } else {
    const status = await currentSiteStatus()
    panel = (
      <>
        {status.hidden && (
          <p role="status" style={{ padding: '0.5rem 16px', background: '#ffe8cc', color: '#5a2d00', border: '1px solid #e08a00', borderRadius: 6 }}>
            <strong>Site is hidden from search engines.</strong> {status.summary} These results do not reflect what search engines will see after launch.
          </p>
        )}
        <SeoAuditClient collections={auditCollections} />
      </>
    )
  }

  return (
    <div className="list-view" style={{ padding: 24, maxWidth: 1200 }}>
      <AreaHeader slug="seo"><h1>SEO</h1></AreaHeader>
      <ListSectionTabs activeKey={active.key} label="SEO sections" tabs={tabs} />
      <div key={active.key} aria-labelledby={sectionTabId(active.key)} className="lst-panel ac-enter" id={SECTION_PANEL_ID} role="tabpanel">
        {panel}
      </div>
    </div>
  )
}
