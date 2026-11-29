import { useSyncExternalStore } from 'react'

import type { Quote } from '@/components/CheckoutExtras'

/**
 * Shares the latest checkout price quote with the Checkout order summary element (Task 40, 23d leftover).
 * CheckoutExtras publishes the quote it already fetched from /api/shop-quote; nothing about payment, shipping,
 * coupon or address state moves, the summary only reads. While a summary element is on the page, the inline
 * totals inside the checkout form are hidden so the figures are not shown twice.
 */
type State = { quote: Quote | null; mounted: number }

let state: State = { quote: null, mounted: 0 }
const listeners = new Set<() => void>()

function set(next: State): void {
  state = next
  listeners.forEach((l) => l())
}

export function publishCheckoutQuote(quote: Quote | null): void {
  if (state.quote !== quote) set({ ...state, quote })
}

export function registerCheckoutSummary(): () => void {
  set({ ...state, mounted: state.mounted + 1 })
  return () => set({ ...state, mounted: Math.max(0, state.mounted - 1) })
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useCheckoutQuote(): State {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
