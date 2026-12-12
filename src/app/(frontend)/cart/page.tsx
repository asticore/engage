import type { Metadata } from 'next'
import React from 'react'

import { CartPageClient } from '@/components/CartPageClient'
import { renderWithTemplate } from '@/features/siteTemplates/render'
import { cartPageReplaced } from '@/features/ecommerce/server/cartPage'
import BuiltPage, { generateMetadata as builtMetadata } from '../[...slug]/page'

export const dynamic = 'force-dynamic'

type Search = Promise<Record<string, string | string[] | undefined>>

/** The cart page. With "Build the cart page in the visual editor" on (Shop switches) and a published page at the slug cart, that page is shown instead. */
export async function generateMetadata(): Promise<Metadata> {
  return (await cartPageReplaced()) ? builtMetadata({ params: Promise.resolve({ slug: ['cart'] }) }) : { title: 'Your cart' }
}

export default async function CartPage({ searchParams }: { searchParams: Search }): Promise<React.ReactElement> {
  if (await cartPageReplaced()) return BuiltPage({ params: Promise.resolve({ slug: ['cart'] }), searchParams }) as unknown as React.ReactElement
  // A Cart page template wraps the cart; the cart exists only through its template (see siteTemplates/screenGate.ts).
  return renderWithTemplate({ kind: 'cart', ctx: { path: '/cart' }, content: <CartPageClient />, screen: 'gate' }) as Promise<React.ReactElement>
}
