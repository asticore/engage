import React from 'react'

import { BuiltWithEngage } from '@/components/BuiltWithEngage'
import { isSafeColor } from '@/lib/blockStyle'
import { getEngine } from '@/lib/engine'

import { AnnouncementBarClient } from './AnnouncementBarClient'
import { HeaderBehaviorClient } from './HeaderBehaviorClient'
import { flag, num, str } from './elementUtil'
import './siteChrome.css'

type P = Record<string, unknown>

const COLOR_RE = /^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/+-]+\))$/i
const color = (value: unknown, fallback: string): string => {
  const raw = str(value).trim()
  return isSafeColor(raw) && COLOR_RE.test(raw) ? raw : fallback
}

/** A site path or an https / mailto / tel address. Anything else (javascript:, data:) is dropped. */
const safeHref = (value: unknown): string => {
  const url = str(value).trim()
  if (!url) return ''
  if (url.startsWith('/') && !url.startsWith('//')) return url
  return /^(https?:\/\/|mailto:|tel:)/i.test(url) ? url : ''
}

export function AnnouncementBarElement(p: P): React.ReactElement | null {
  const text = str(p.text).trim()
  if (!text) return null
  return (
    <AnnouncementBarClient
      text={text.slice(0, 300)}
      href={safeHref(p.linkUrl)}
      dismissible={flag(p.dismissible, true)}
      background={color(p.background, '#111827')}
      textColor={color(p.textColor, '#ffffff')}
    />
  )
}

export function HeaderBehaviorElement(p: P): React.ReactElement {
  return (
    <HeaderBehaviorClient
      sticky={flag(p.sticky, true)}
      transparentAtTop={flag(p.transparentAtTop, false)}
      threshold={Math.round(num(p.threshold, 80, 10, 600))}
      scrolledBackground={color(p.scrolledBackground, '#ffffff')}
      shadow={flag(p.shadow, true)}
      shrink={flag(p.shrink, false)}
      hideOnScrollDown={flag(p.hideOnScrollDown, false)}
    />
  )
}

export async function SiteCopyrightElement(p: P): Promise<React.ReactElement | null> {
  let site = ''
  try {
    const engine = await getEngine()
    const settings = (await engine.findGlobal({ slug: 'site-settings', depth: 0 }).catch((): null => null)) as { siteName?: string } | null
    site = str(settings?.siteName)
  } catch {
    site = ''
  }
  const template = str(p.text).trim() || '\u00A9 {year} {site}. All rights reserved.'
  const line = template.replace(/\{year\}/g, String(new Date().getFullYear())).replace(/\{site\}/g, site)
  return <p className="be-el-copyright">{line.slice(0, 300)}</p>
}

export function BuiltWithElement(): React.ReactElement {
  return <BuiltWithEngage />
}

export const SITE_CHROME_COMPONENTS: Record<string, React.ComponentType<P>> = {
  'announcement-bar': AnnouncementBarElement as never,
  'header-behavior': HeaderBehaviorElement as never,
  'site-copyright': SiteCopyrightElement as never,
  'built-with': BuiltWithElement as never,
}
