'use client'

import React, { useEffect } from 'react'

import { registerCheckoutSummary, useCheckoutQuote } from '@/components/checkoutSummaryStore'
import { useShopCurrency } from '@/components/ShopCurrencyContext'
import { useCart } from '@/engine/commerce/react'
import { formatMoney } from '@/features/ecommerce/lib/money'
import { useStoreText } from '@/features/uiStrings/StoreTextsContext'

/**
 * The checkout order summary as its own element (Task 40, 23d leftover). It only reads the quote the checkout form
 * already fetched, so the payment flow is untouched. While it is on the page the form hides its own totals.
 */
export const CheckoutSummary: React.FC<{ showItems?: boolean; heading?: string }> = ({ showItems = true, heading = '' }) => {
  const t = useStoreText()
  const currency = useShopCurrency()
  const { cart } = useCart()
  const { quote } = useCheckoutQuote()
  useEffect(() => registerCheckoutSummary(), [])
  const money = (c: number) => formatMoney(c, currency)
  const items = cart?.items ?? []

  return (
    <section data-checkout-part="summary" aria-label={heading || 'Order summary'}>
      {heading ? <h2>{heading}</h2> : null}
      {showItems && items.length > 0 ? (
        <ul className="m-0 mb-4 list-none p-0">
          {items.map((item) => {
            const p = item.product as unknown
            const title = typeof p === 'object' && p !== null ? String((p as { title?: unknown }).title ?? 'Item') : 'Item'
            return (
              <li key={item.id} className="flex justify-between gap-3 border-b border-[var(--color-line)] py-2">
                <span>{title} x {item.quantity}</span>
              </li>
            )
          })}
        </ul>
      ) : null}
      {quote ? (
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1">
          <dt>{t('store.subtotal')}</dt><dd>{money(quote.subtotalCents)}</dd>
          {quote.discountCents > 0 && (<><dt>Discount ({quote.coupon?.code})</dt><dd>-{money(quote.discountCents)}</dd></>)}
          {quote.shippingOptions.length > 0 && (<><dt>{t('store.shipping')}</dt><dd>{money(quote.shippingCents)}</dd></>)}
          {(quote.giftWrapCents ?? 0) > 0 && (<><dt>{t('store.checkout.giftWrap')}</dt><dd>{money(quote.giftWrapCents ?? 0)}</dd></>)}
          {quote.taxLines.map((tl) => (<React.Fragment key={tl.name + tl.ratePct}><dt>{tl.name} ({tl.ratePct}%){quote.pricesIncludeTax ? ' included' : ''}</dt><dd>{money(tl.taxCents)}</dd></React.Fragment>))}
          <dt className="font-bold">Total</dt><dd className="font-bold">{money(quote.totalCents)}</dd>
          {quote.storedValue && quote.storedValue.coveredCents > 0 && (
            <>
              {quote.storedValue.cards.map((c) => (<React.Fragment key={c.code}><dt>{t('store.checkout.giftCardCode', { code: c.code })}</dt><dd>-{money(c.cents)}</dd></React.Fragment>))}
              {quote.storedValue.creditCents > 0 && (<><dt>{t('store.storeCredit')}</dt><dd>-{money(quote.storedValue.creditCents)}</dd></>)}
              <dt className="font-bold">{t('store.checkout.payByCard')}</dt><dd className="font-bold">{money(quote.storedValue.payableCents)}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="opacity-70">{t('store.checkout.enterAddressTotal')}</p>
      )}
    </section>
  )
}
