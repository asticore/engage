'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

import { SignOutButton } from '@/features/accounts/components/AccountForms'

import { DropdownPanelClient } from './DropdownPanelClient'
import { str } from './elementUtil'
import './portalMenu.css'

type P = Record<string, unknown>
type Item = { label: string; href: string }

/** Only same-site paths: no scheme, no protocol-relative address. */
const safeHref = (v: string): string => (v.startsWith('/') && !v.startsWith('//') && !/[\s\\]/.test(v) ? v : '')

const itemsOf = (v: unknown): Item[] =>
  (Array.isArray(v) ? v : [])
    .map((i) => ({ label: str((i as P)?.label).trim(), href: safeHref(str((i as P)?.href).trim()) }))
    .filter((i) => i.label && i.href)
    .slice(0, 24)

/** The member menu: tabs, a side list or a dropdown. The current page gets aria-current. */
export function PortalMenuElement(props: P): React.ReactElement {
  const path = usePathname() || ''
  const items = itemsOf(props.items)
  const layout = props.layout === 'vertical' || props.layout === 'dropdown' ? props.layout : 'horizontal'
  const look = props.style === 'underline' || props.style === 'plain' ? props.style : 'pills'
  const current = (href: string): boolean => (href === '/account' ? path === href : path === href || path.startsWith(`${href}/`))
  const list = (
    <nav aria-label={str(props.ariaLabel) || 'Member menu'} className={`eg-pm eg-pm--${layout} eg-pm--${look}`}>
      <ul>
        {items.map((i) => (
          <li key={i.href + i.label}>
            <Link href={i.href} aria-current={current(i.href) ? 'page' : undefined}>{i.label}</Link>
          </li>
        ))}
        {props.showSignOut !== false ? <li className="eg-pm__out"><SignOutButton /></li> : null}
      </ul>
    </nav>
  )
  if (layout !== 'dropdown') return list
  return (
    <DropdownPanelClient label={str(props.dropdownLabel) || 'Menu'} icon="menu" badge="none" mode="dropdown" openOn="click" align="right" width={260} style="link" ariaLabel={str(props.ariaLabel) || 'Member menu'}>
      {list}
    </DropdownPanelClient>
  )
}

export const PORTAL_MENU_COMPONENTS: Record<string, React.ComponentType<P>> = { 'portal-menu': PortalMenuElement }
