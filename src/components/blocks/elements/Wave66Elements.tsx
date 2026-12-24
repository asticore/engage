'use client'

import { announceCartAdded } from '@/features/ecommerce/lib/miniCart'
import { useCart } from '@/engine/commerce/react'
import Link from 'next/link'
import React, { useState } from 'react'

// Styles: src/styles/public-components.css (one stylesheet for public pages).

/** Wave 66 client islands: the cart button and the live cart count. Server wrappers are in Wave66Server.tsx. */

const CART = String.fromCodePoint(0x1f6d2)

export const AddToCartControl: React.FC<{ productId: number; label: string; showQuantity: boolean; disabled: boolean }> = ({ productId, label, showQuantity, disabled }) => {
  const { addItem, isLoading } = useCart()
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const click = async () => {
    const result = await addItem({ product: productId }, Math.max(1, Math.min(99, qty || 1)))
    if (result === null) announceCartAdded()
    setFailure(result)
    setAdded(true)
  }
  return (
    <div className="w66-atc">
      {showQuantity && (
        <input className="w66-qty" type="number" min={1} max={99} value={qty} aria-label="Quantity" disabled={disabled} onChange={(e) => setQty(Number(e.target.value))} />
      )}
      <button type="button" className="btn btn--primary" onClick={click} disabled={disabled || isLoading}>
        {disabled ? 'Out of stock' : isLoading ? 'Adding...' : label}
      </button>
      <span role="status" className="w66-note">
        {added && !isLoading ? (failure ? <span role="alert">{failure}</span> : <Link href="/cart">Added. View cart</Link>) : null}
      </span>
    </div>
  )
}

export const CartLinkControl: React.FC<{ label: string; showCount: boolean }> = ({ label, showCount }) => {
  const { cart } = useCart()
  const count = cart?.items?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0
  return (
    <Link href="/cart" className="w66-cart" aria-label={count > 0 ? `${label} (${count} items)` : label}>
      <span aria-hidden="true">{CART}</span>
      {showCount && count > 0 && <span className="w66-badge">{count}</span>}
    </Link>
  )
}
