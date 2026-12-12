import React, { Suspense } from 'react'

import { renderWithTemplate } from '@/features/siteTemplates/render'
import { CheckoutForm } from '@/components/CheckoutForm'
import { CheckoutCurrencyNote } from '@/components/CheckoutCurrencyNote'
import { siteNameOf } from '@/features/brand/siteName'
import { getSiteSnapshot } from '@/features/speed/siteSnapshot'

// The name comes from the request's shared site snapshot (already read by the root layout), so no extra read.
export async function generateMetadata() {
  const siteName = siteNameOf((await getSiteSnapshot()).settings)
  return { title: `Checkout | ${siteName}` }
}

export default async function CheckoutPage() {
  const body = (
    <div className="page-shell checkout-page">
      <h1>Checkout</h1>
      <CheckoutCurrencyNote />
      <Suspense fallback={null}>
        <CheckoutForm />
      </Suspense>
    </div>
  )
  // A Checkout page template wraps the checkout; the checkout exists only through its template (see siteTemplates/screenGate.ts).
  return renderWithTemplate({ kind: 'checkout', ctx: { path: '/checkout' }, content: body, screen: 'gate' })
}
