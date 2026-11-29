'use client'

import React, { useState } from 'react'

/** Shop-wide switch for cloaked affiliate links. Saves as soon as it is changed. */
export function OutboundCloakSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial)
  const [message, setMessage] = useState('')
  const change = async (next: boolean): Promise<void> => {
    setOn(next)
    setMessage('Saving...')
    const res = await fetch('/api/admin-outbound-links', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cloak: next }),
    }).catch((): null => null)
    if (res?.ok) setMessage('Saved.')
    else {
      setOn(!next)
      setMessage('Could not save. Only an admin can change this.')
    }
  }
  return (
    <p>
      <label>
        <input type="checkbox" checked={on} onChange={(e) => void change(e.target.checked)} /> Use cloaked links (<code>/go/&lt;product&gt;</code>) on buy buttons. Off sends visitors straight to the address and clicks are not counted. A product can override this.
      </label>{' '}
      <span role="status">{message}</span>
    </p>
  )
}
