'use client'

import React, { useEffect, useState } from 'react'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

type Logo = { url: string; width: number; height: number } | null
type LogoInfo = { siteName: string; logo: Logo; logos: Array<{ id: string; name: string; url: string; width?: number; height?: number }> }
type MenuItem = { label: string; children: Array<{ label: string }> }

const cache = new Map<string, Promise<unknown>>()
/** One request per address for the whole editor session (the canvas redraws often). */
function once<T>(url: string): Promise<T> {
  let hit = cache.get(url)
  if (!hit) {
    hit = fetch(url, { credentials: 'include' }).then((res): Promise<unknown> => (res.ok ? res.json() : Promise.resolve(null))).catch((): null => null)
    cache.set(url, hit)
  }
  return hit as Promise<T>
}
/** Forget what was read, so a changed logo or menu shows (called when the editor reloads them). */
export const resetSiteElementPreview = (): void => cache.clear()

/**
 * What the canvas shows for the Site logo and Menu elements: the real logo and the real menu links, at the height
 * they have on the live page, instead of a tall "reads live site data" box. Click it to edit its settings.
 */
export const SiteElementPreview: React.FC<{ elementType: 'site-logo' | 'nav-menu'; props: Record<string, unknown> }> = ({ elementType, props }) => {
  const t = useAdminT()
  const [logo, setLogo] = useState<LogoInfo | null>(null)
  const [items, setItems] = useState<MenuItem[] | null>(null)
  const menuId = typeof props.menuId === 'string' ? props.menuId : ''

  useEffect(() => {
    let live = true
    if (elementType === 'site-logo') void once<LogoInfo | null>('/api/site-logos?current=1').then((d) => live && setLogo(d))
    else void once<{ items?: MenuItem[] } | null>(`/api/site-menus?resolve=${encodeURIComponent(menuId)}`).then((d) => live && setItems(d?.items ?? []))
    return () => {
      live = false
    }
  }, [elementType, menuId])

  if (elementType === 'site-logo') {
    if (!logo) return <div className="ve-sample-text">…</div>
    const width = Math.min(400, Math.max(40, Number(props.width) || 160))
    const picked = typeof props.logoId === 'string' && props.logoId ? logo.logos.find((l) => l.id === props.logoId) : undefined
    const url = picked?.url ?? logo.logo?.url
    if (!url) return <span style={{ fontWeight: 700, fontSize: 20 }}>{logo.siteName || t('ve.x.siteElementPreview.siteLogo')}</span>
    return <img src={url} alt="" width={width} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
  }

  if (!items) return <div className="ve-sample-text">…</div>
  if (items.length === 0) return <div className="ve-sample-text">{t('ve.x.siteElementPreview.menuNoLinks')}</div>
  const vertical = props.layout === 'vertical'
  return (
    <nav aria-label={t('ve.x.siteElementPreview.menuPreview')}>
      <ul style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', flexWrap: 'wrap', gap: vertical ? 6 : 24, listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map((item, i) => (
          <li key={i} style={{ whiteSpace: 'nowrap' }}>
            {item.label}
            {item.children.length > 0 ? ' \u25BE' : ''}
          </li>
        ))}
      </ul>
    </nav>
  )
}
