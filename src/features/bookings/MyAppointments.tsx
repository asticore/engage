import React from 'react'

import { portalFormatLocale } from '@/features/accounts/orders'
import { currentPortalLocale } from '@/features/multilingual/portalLocaleServer'
import { loadStrings, t } from '@/features/uiStrings'
import type { UiStringKey } from '@/features/uiStrings/keys'

import { cancelError } from './service'
import * as store from './store'
import { CancelAppointment } from './CancelAppointment'
import { rawD1 } from '@/features/ecommerce/server/db'

/** The signed-in customer's appointments (booking pages), upcoming first. Only call it for a confirmed email. */
export async function MyAppointments({ email }: { email: string }): Promise<React.ReactElement | null> {
  const locale = await currentPortalLocale().catch((): null => null)
  if (locale) await loadStrings(locale)
  const d1 = (await rawD1().catch((): null => null)) as never as store.D1 | null
  if (!d1) return null
  const bookings = await store.listBookingsByEmail(d1, email).catch((): store.Booking[] => [])
  if (bookings.length === 0) return null
  const types = new Map<number, string>()
  for (const b of bookings) if (!types.has(b.typeId)) types.set(b.typeId, (await store.getType(d1, b.typeId).catch((): null => null))?.title ?? t('store.appointments.fallbackType', locale))
  const now = new Date()
  const upcoming = bookings.filter((b) => b.startMs > now.getTime()).sort((a, b) => a.startMs - b.startMs)
  const past = bookings.filter((b) => b.startMs <= now.getTime())
  const when = (b: store.Booking): string => new Intl.DateTimeFormat(portalFormatLocale(locale), { dateStyle: 'full', timeStyle: 'short', timeZone: b.timeZone }).format(new Date(b.startMs))
  return (
    <section className="account-section">
      <h2>{t('store.appointments.title', locale)}</h2>
      {[...upcoming, ...past].map((b) => (
        <article className="account-card" key={b.id}>
          <h3>{types.get(b.typeId)}</h3>
          <p>{when(b)} ({b.timeZone.replace(/_/g, ' ')})</p>
          <p className="account-muted">{t('store.appointments.bookingLine', locale, { number: b.number, status: t(`store.booking.status.${b.status}` as UiStringKey, locale) })}</p>
          {cancelError(b, now) === null ? <CancelAppointment id={b.id} label={t('store.appointments.cancel', locale)} failed={t('store.appointments.failed', locale)} /> : null}
        </article>
      ))}
    </section>
  )
}
