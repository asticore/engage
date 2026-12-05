'use client'

import { CART_NOTE_KEY, composeOrderNote, parseCartNote } from '@/features/ecommerce/lib/cartNote'
import { useStoreText } from '@/features/uiStrings/StoreTextsContext'
import { useAddresses, useCart, usePayments } from '@/engine/commerce/react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js/pure'
import type { Stripe } from '@stripe/stripe-js'
import { useRouter, useSearchParams } from 'next/navigation'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { decodeHandoff, type Handoff } from '@/features/forms/checkoutHandoff'

import { OrderBump } from '@/components/OrderBump'
import { CheckoutExtras, type CheckoutInput } from '@/components/CheckoutExtras'
import { OfflinePaymentOptions } from '@/components/OfflinePaymentOptions'
import { PayPalButton } from '@/components/PayPalButton'
import { PlaceCaptcha } from '@/features/security/PlaceCaptcha'

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ''

type InitiatePaymentResult = {
  clientSecret?: string
  message?: string
  paidInFull?: boolean
  orderID?: number
}

function readStoredCart(): { id: number; secret: string } | null {
  try {
    const raw = window.localStorage.getItem('gracengatsby-cart')
    return raw ? (JSON.parse(raw) as { id: number; secret: string }) : null
  } catch {
    return null
  }
}

const CheckoutInner: React.FC<{ stripePromise: Promise<Stripe | null> }> = ({ stripePromise }) => {
  const t = useStoreText()
  const { cart, addItem, isLoading: cartLoading } = useCart()
  const { addresses } = useAddresses()
  const { initiatePayment, confirmOrder, isLoading } = usePayments()
  const router = useRouter()

  const searchParams = useSearchParams()
  // A form that ends at the checkout sends the visitor here with a product and their details. Read once.
  const handoff = useMemo<Handoff | null>(() => {
    const token = searchParams.get('handoff')
    return token ? decodeHandoff(token) : null
  }, [searchParams])
  const handoffDone = useRef(false)
  const cardCaptcha = useRef<HTMLDivElement>(null)
  const [captchaRound, setCaptchaRound] = useState(0) // bumped after a PayPal try so the card-checkout challenge is renewed
  const [email, setEmail] = useState(handoff?.customer.email ?? '')
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [extras, setExtras] = useState<CheckoutInput | null>(null)
  const [extrasReady, setExtrasReady] = useState(false)
  const onExtras = useCallback((v: CheckoutInput, ready: boolean) => {
    setExtras(v)
    setExtrasReady(ready)
  }, [])
  const cartRef = useMemo(() => (cart?.id && cart.secret ? { id: cart.id, secret: String(cart.secret) } : readStoredCart()), [cart])

  const hasItems = (cart?.items?.length || 0) > 0

  useEffect(() => {
    if (!handoff || handoffDone.current || cartLoading || !cart) return
    handoffDone.current = true
    void addItem({ product: handoff.product, variation: handoff.variation ?? null }, handoff.quantity).then(() => router.replace('/checkout'))
  }, [handoff, cart, cartLoading, addItem, router])
  const initial = useMemo(() => {
    const c = handoff?.customer
    // The note and gift message from the cart page fill the Order notes field (Task 23c).
    let cartNote = ''
    try {
      cartNote = composeOrderNote(parseCartNote(window.localStorage.getItem(CART_NOTE_KEY)))
    } catch {
      // No saved note.
    }
    if (!c) return cartNote ? { address: {} as Record<string, string>, fields: { orderNotes: cartNote } as Record<string, string> } : undefined
    const [firstName = '', ...rest] = (c.name ?? '').split(/\s+/)
    const address: Record<string, string> = {}
    if (firstName) address.firstName = firstName
    if (rest.length) address.lastName = rest.join(' ')
    if (c.line1) address.addressLine1 = c.line1
    if (c.city) address.city = c.city
    if (c.state) address.state = c.state
    if (c.postcode) address.postalCode = c.postcode
    if (c.country) address.country = c.country.toUpperCase().slice(0, 2)
    const fields: Record<string, string> = {}
    if (c.phone) fields.phone = c.phone
    const note = [c.note, handoff?.entry ? `Form entry ${handoff.entry}` : ''].filter(Boolean).join(' | ')
    if (note || cartNote) fields.orderNotes = [note, cartNote].filter(Boolean).join('\n')
    return { address, fields }
  }, [handoff])

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!email) {
      setError(t('store.enterEmail'))
      return
    }

    // The CAPTCHA tokens (card payment place), when the shop asks for them.
    const captchaTokens: Record<string, string> = {}
    for (const field of ['cf-turnstile-response', 'g-recaptcha-response', 'captcha-answer', 'captcha-token']) {
      const value = cardCaptcha.current?.querySelector<HTMLInputElement>(`input[name="${field}"]`)?.value
      if (value) captchaTokens[field] = value
    }

    try {
      const result = (await initiatePayment('stripe', {
        additionalData: {
          ...captchaTokens,
          billingAddress: extras?.address ?? addresses?.[0],
          customerEmail: email,
          shippingAddress: extras?.address ?? addresses?.[0],
          couponCode: extras?.couponCode,
          shippingOptionId: extras?.shippingOptionId,
          checkoutFields: extras?.checkoutFields,
          giftCardCodes: extras?.giftCardCodes,
          useStoreCredit: extras?.useStoreCredit,
          giftWrap: extras?.giftWrap,
        },
      })) as InitiatePaymentResult

      // Gift cards and store credit covered everything: the order is already paid, no card step.
      if (result?.paidInFull) {
        router.push(`/checkout/success${result.orderID ? `?order=${result.orderID}` : ''}`)
        return
      }

      if (!result?.clientSecret) {
        throw new Error(result?.message || t('store.checkout.startFailed'))
      }

      setClientSecret(result.clientSecret)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('store.checkout.startFailed'))
    }
  }

  const handlePay = async (stripe: Stripe, elements: ReturnType<typeof useElements>) => {
    if (!elements) return
    setSubmitting(true)
    setError(null)

    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      confirmParams: {
        payment_method_data: { billing_details: { email } },
      },
      elements,
      redirect: 'if_required',
    })

    if (stripeError) {
      setError(stripeError.message || t('store.checkout.paymentFailed'))
      setSubmitting(false)
      return
    }

    if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') {
      try {
        // confirmOrder (`@/engine/commerce/react`) is properly typed now
        // that it's this app's own hook, not the plugin's untyped one - no
        // cast needed.
        const order = await confirmOrder('stripe', {
          additionalData: {
            customerEmail: email,
            paymentIntentID: paymentIntent.id,
          },
        })

        router.push(`/checkout/success${order?.orderID ? `?order=${order.orderID}` : ''}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : t('store.checkout.confirmFailed'))
      }
    }

    setSubmitting(false)
  }

  if (!hasItems) {
    return <p>Your cart is empty.</p>
  }

  if (!clientSecret) {
    return (
      <form className="flex flex-col gap-4" onSubmit={handleInitiate}>
        <label className="flex flex-col gap-1.5 text-[0.85rem] uppercase tracking-[0.06em]">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="border border-[var(--color-line)] bg-[var(--color-cream)] p-3 font-[family-name:var(--font-body)] text-base"
          />
        </label>
        <OrderBump />
        <CheckoutExtras cartRef={cartRef} email={email} onChange={onExtras} initial={initial} />
        <PayPalButton cartRef={cartRef} email={email} extras={extrasReady ? extras : null} captchaRef={cardCaptcha} onAttempt={() => setCaptchaRound((n) => n + 1)} />
        <OfflinePaymentOptions cartRef={cartRef} email={email} extras={extrasReady ? extras : null} />
        <div ref={cardCaptcha}>
          <PlaceCaptcha place="cardCheckout" refreshKey={`${error ?? ''}|${captchaRound}`} />
        </div>
        {error && <p className="form-error">{error}</p>}
        {publishableKey && (
          <button type="submit" className="btn btn--primary" disabled={isLoading || !extrasReady}>
            {isLoading ? t('store.checkout.preparing') : t('store.checkout.continue')}
          </button>
        )}
      </form>
    )
  }

  return (
    <Elements options={{ clientSecret }} stripe={stripePromise}>
      <PaymentStep email={email} error={error} onPay={handlePay} submitting={submitting} />
    </Elements>
  )
}

const PaymentStep: React.FC<{
  email: string
  error: string | null
  submitting: boolean
  onPay: (stripe: Stripe, elements: ReturnType<typeof useElements>) => void
}> = ({ error, onPay, submitting }) => {
  const stripe = useStripe()
  const elements = useElements()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!stripe) return
    onPay(stripe, elements)
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <PaymentElement />
      {error && <p className="form-error">{error}</p>}
      <button type="submit" className="btn btn--primary" disabled={!stripe || submitting}>
        {submitting ? 'Processing...' : 'Pay now'}
      </button>
    </form>
  )
}

export const CheckoutForm: React.FC = () => {
  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : Promise.resolve(null)),
    [],
  )

  // No Stripe key is a PayPal-only site: the form still renders so the PayPal button can show (see CheckoutInner).
  return <CheckoutInner stripePromise={stripePromise} />
}
