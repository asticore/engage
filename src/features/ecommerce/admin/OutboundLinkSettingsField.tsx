'use client'

import React, { useEffect, useState } from 'react'

import { useDocumentInfo } from '@/engine/ui'

type Links = { cloak: boolean; products: Record<string, { cloak?: boolean; disclosure?: string }> }

/** Per-product link choices under the external product address: cloaked link on, off or the shop default, and a disclosure line of its own. Saves by itself with its own button. */
export function OutboundLinkSettingsField() {
  const info = useDocumentInfo() as { id?: number | string }
  const id = info?.id ? String(info.id) : ''
  const [shop, setShop] = useState(true)
  const [cloak, setCloak] = useState<'default' | 'on' | 'off'>('default')
  const [disclosure, setDisclosure] = useState('')
  const [message, setMessage] = useState('')
  useEffect((): void => {
    if (!id) return
    void fetch('/api/admin-outbound-links', { credentials: 'include' })
      .then((res) => (res.ok ? (res.json() as Promise<Links>) : null))
      .then((links) => {
        if (!links) return
        setShop(links.cloak)
        const own = links.products[id]
        setCloak(own?.cloak === undefined ? 'default' : own.cloak ? 'on' : 'off')
        setDisclosure(own?.disclosure ?? '')
      })
      .catch((): void => undefined)
  }, [id])
  if (!id) return <p style={{ opacity: 0.7 }}>Save the product to set its link options.</p>
  const save = async (): Promise<void> => {
    setMessage('Saving...')
    const res = await fetch('/api/admin-outbound-links', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: Number(id), cloak: cloak === 'default' ? null : cloak === 'on', disclosure }),
    }).catch((): null => null)
    setMessage(res?.ok ? 'Saved.' : 'Could not save. Try again.')
  }
  return (
    <div style={{ margin: '0.5rem 0', display: 'grid', gap: '0.5rem', maxWidth: 520 }}>
      <label>
        Cloaked link{' '}
        <select value={cloak} onChange={(e) => setCloak(e.target.value as 'default' | 'on' | 'off')}>
          <option value="default">Shop setting ({shop ? 'on' : 'off'})</option>
          <option value="on">On (counts clicks)</option>
          <option value="off">Off (goes straight to the address, clicks not counted)</option>
        </select>
      </label>
      <label>
        Disclosure line for this product
        <textarea value={disclosure} maxLength={300} rows={2} onChange={(e) => setDisclosure(e.target.value)} placeholder="Blank uses the site text: We may earn a commission if you buy through this link." style={{ width: '100%' }} />
      </label>
      <div>
        <button type="button" onClick={() => void save()}>Save link options</button> <span role="status">{message}</span>
      </div>
    </div>
  )
}
