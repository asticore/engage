import React from 'react'

import { PastDueBanner } from './PastDueBanner'
import type { PortalStringKey } from '@/features/multilingual/portalStrings'

import { accountTexts } from '../portalCopy'
import { SCREEN_KEYWORDS, SETTINGS_FIELDS } from '../portalSearch'
import { portalSettings } from '../memberEvents'
import { renderWithTemplate } from '@/features/siteTemplates/render'
import { resolveSiteTemplate } from '@/features/siteTemplates/resolve'
import { AccountNav } from './AccountNav'
import { AccountSwitcher } from './AccountSwitcher'
import { PortalSearch } from './PortalSearch'
import { PortalTextProvider } from './PortalText'
import { AccountStyles } from './styles'

/**
 * The frame around every signed-in screen, and the plainer one around the four
 * sign-in screens.
 *
 * The navigation lives here rather than in the site header because it only
 * exists inside the account area - which keeps the header, and the layout that
 * builds it, untouched by this feature. The nav itself is `AccountNav` (a
 * `'use client'` component, for its off-canvas-drawer toggle state on mobile -
 * added 2026-09-26, see that file's header comment) - this shell stays a
 * plain Server Component.
 *
 * Both shells load the visitor's translated strings and hand them to the client
 * components below through `PortalTextProvider`.
 */

const LINKS: { href: string; key: PortalStringKey }[] = [
  { href: '/account', key: 'nav.overview' },
  { href: '/account/orders', key: 'nav.orders' },
  { href: '/account/store-credit', key: 'nav.storeCredit' },
  { href: '/account/subscriptions', key: 'nav.subscriptions' },
  { href: '/account/addresses', key: 'nav.addresses' },
  { href: '/account/bookings', key: 'nav.bookings' },
  { href: '/account/profile', key: 'nav.profile' },
  { href: '/account/privacy', key: 'nav.privacy' },
]

/** The Organizations link shows only while that feature is switched on (Security settings). Any read failure hides it. */
const organizationsOn = async (): Promise<boolean> => {
  try {
    const [{ getEngine }, { getSecuritySettings }] = await Promise.all([import('@/lib/engine'), import('@/features/security/settings')])
    return (await getSecuritySettings((await getEngine()) as never)).organizations.enabled
  } catch {
    return false
  }
}

/**
 * What the Member account screens template (if any) already supplies. With a template the page title and the search box
 * belong to it (add a heading or search element there), so the built-in ones are not rendered. A Member menu in the
 * template also replaces the built-in tabs. Any problem means no template.
 */
export const accountTemplateState = async (): Promise<{ hasTemplate: boolean; hasMenu: boolean }> => {
  try {
    const template = await resolveSiteTemplate('account', { path: '/account' })
    if (!template) return { hasTemplate: false, hasMenu: false }
    return { hasTemplate: true, hasMenu: JSON.stringify(template.blocks ?? []).includes('"elementType":"portal-menu"') }
  } catch {
    return { hasTemplate: false, hasMenu: false }
  }
}

/** True when the Member account screens template already holds a Member menu. */
export const templateHasMenu = async (): Promise<boolean> => (await accountTemplateState()).hasMenu

export const AccountShell = async ({
  title,
  current,
  children,
}: {
  title: string
  current: string
  children: React.ReactNode
}) => {
  const tx = await accountTexts()
  const portal = await portalSettings()
  const onlyEvents = portal.eventsOnly
  const entries: { href: string; key: PortalStringKey | null }[] = onlyEvents
    ? [{ href: '/account/events', key: null }]
    : (await organizationsOn())
    ? [...LINKS.slice(0, -1), { href: '/account/organizations', key: 'nav.organizations' as const }, LINKS[LINKS.length - 1]]
    : LINKS
  const links = entries.map((entry) => ({ href: entry.href, label: entry.key ? tx(entry.key) : 'Events' }))
  if (portal.documents.length > 0) links.push({ href: '/account/documents', label: 'Helpful documents' })
  if (portal.newsletters.length > 0) links.push({ href: '/account/newsletters', label: 'Newsletters' })
  if (portal.businesses.length > 0) links.push({ href: '/account/businesses', label: 'Community businesses' })
  const { hasTemplate, hasMenu } = await accountTemplateState()
  const searchScreens = links.map((link) => ({ ...link, keywords: SCREEN_KEYWORDS[link.href] }))
  const searchSettings = (onlyEvents ? [] : SETTINGS_FIELDS).map((field) => ({ href: field.href, label: tx(field.key), keywords: field.keywords }))
  const body = (
    <PortalTextProvider strings={tx.dictionary}>
      <div className="page-shell">
        <AccountStyles />
        {hasTemplate ? null : <h1>{title}</h1>}
        <AccountSwitcher />
        {hasTemplate ? null : <PortalSearch links={searchScreens} settings={searchSettings} account />}
        <div className="account">
          {hasMenu ? null : <AccountNav links={links} current={current} />}
          <div className="account-panel">
            <PastDueBanner />
            {children}
          </div>
        </div>
      </div>
    </PortalTextProvider>
  )
  // A Member account screens template (Templates) wraps every signed-in account screen; without one the built-in frame shows.
  return renderWithTemplate({ kind: 'account', ctx: { path: '/account' }, content: body, screen: 'gate' })
}

/** Sign in, register, forgotten password, reset - no navigation to show yet. */
export const AuthShell: React.FC<{ title: string; intro?: string; children: React.ReactNode }> = async ({
  title,
  intro,
  children,
}) => {
  const tx = await accountTexts()
  const body = (
    <PortalTextProvider strings={tx.dictionary}>
      <div className="page-shell">
        <AccountStyles />
        <h1>{title}</h1>
        {intro ? <p>{intro}</p> : null}
        <AccountSwitcher />
        {children}
      </div>
    </PortalTextProvider>
  )
  return renderWithTemplate({ kind: 'account-auth', ctx: { path: '/account/sign-in' }, content: body, screen: 'gate' })
}
