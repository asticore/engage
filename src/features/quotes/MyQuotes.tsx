import React from 'react'

import { rawD1 } from '@/features/ecommerce/server/db'

import { currentPortalLocale } from '@/features/multilingual/portalLocaleServer'
import { portalTextFor } from '@/features/multilingual/portalStrings'
import { portalFormatLocale } from '@/features/accounts/orders'

import { OpenQuote } from './OpenQuote'
import { effectiveStatus, portalCanOpen } from './logic'
import * as store from './store'

const money = (cents: number, currency: string, locale: string): string => new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100)

/** The signed-in customer's quote, offer and item requests, with Open quote where a quote is waiting. Only call it for a confirmed email. */
export async function MyQuotes({ email }: { email: string }): Promise<React.ReactElement | null> {
  const d1 = (await rawD1().catch((): null => null)) as never as store.D1 | null
  if (!d1) return null
  const requests = await store.listByEmail(d1, email).catch((): store.QuoteRequest[] => [])
  if (requests.length === 0) return null
  const now = new Date()
  const portalLocale = await currentPortalLocale()
  const tx = portalTextFor(portalLocale)
  const dateLocale = portalFormatLocale(portalLocale)
  return (
    <section className="account-section">
      <h2>{tx('quotes.title')}</h2>
      {requests.map((r) => (
        <article className="account-card" key={r.id}>
          <h3>{r.number} · {tx(`quotes.kind.${r.kind}`)}</h3>
          <p className="account-muted">{tx(`quotes.status.${effectiveStatus(r.status, r.validUntil, now)}`)}{r.totalCents !== null ? ` · ${tx('quotes.quoted', { amount: money(r.totalCents, r.currency, dateLocale) })}` : ''}{r.validUntil && r.totalCents !== null ? ` · ${tx('quotes.validUntil', { date: r.validUntil.slice(0, 10) })}` : ''}</p>
          {portalCanOpen(r, now) ? <OpenQuote id={r.id} label={tx('quotes.open')} failed={tx('quotes.failed')} /> : null}
        </article>
      ))}
    </section>
  )
}
