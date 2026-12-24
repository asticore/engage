'use client'

import React, { useEffect, useState } from 'react'
import { useField } from '@/engine/ui'
import type { Field } from '@/engine'
import { siteStatus } from '@/features/site/visibility'

/**
 * Task 55: Live or Staging card. Replaces the plain "site indexable" checkbox. Staging is read-only (host setting);
 * on a live site the switch "Hide from search engines" saves as seo.siteIndexable (off = hidden).
 */
export function SiteStatusField({ path }: { field: Field; path: string; readOnly?: boolean }) {
  const { value, setValue } = useField<boolean | null | undefined>({ path })
  const [staging, setStaging] = useState(false)
  useEffect(() => {
    let live = true
    fetch('/api/admin-site-status', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { staging?: boolean } | null) => {
        if (live && d?.staging) setStaging(true)
      })
      .catch((): void => undefined)
    return (): void => {
      live = false
    }
  }, [])
  const hidden = value === false
  const status = siteStatus(staging, hidden)
  return (
    <div className="field-type" data-site-status={status.kind} style={{ border: '1px solid var(--theme-elevation-150, #ccc)', borderRadius: 8, padding: 12 }}>
      <strong>Site status: {status.label}</strong>
      <p className="field-description">{status.summary}</p>
      {!staging && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" role="switch" className="eg-switch" checked={hidden} onChange={(e) => setValue(!e.target.checked)} />
          Hide from search engines
        </label>
      )}
      {!staging && <p className="field-description">Use during a relaunch. Adds a noindex header and tag, disallows everything in robots.txt and stops search engine pings. Off by default. Staging is set by the host and is not changed here.</p>}
    </div>
  )
}
