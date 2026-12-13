import Link from 'next/link'
import React from 'react'

import { loadCalendarEvents } from '@/features/calendar/feed'
import { loadSiteDetails } from '@/features/site/details'
import { formatDateTime } from '@/features/site/format'

import { excludeProtected } from '@/features/visibility/excludeProtected'

import { canSubmitEvents, eventsForMember, memberViewer, type MemberEvent } from '../memberEvents'
import { requireCustomer } from '../guards'
import { MemberEventForm } from './AccountForms'
import { SubmitEventDialog } from './SubmitEventDialog'
import { AccountShell } from './AccountShell'

/**
 * The member event portal: a month calendar (published events plus the member's own submissions), the submit form and the
 * member's own submitted events with their review status. Server component; the month comes from `?month=YYYY-MM`.
 */

const STATUS_LABEL: Record<MemberEvent['status'], string> = { pending: 'Pending review', approved: 'Approved', declined: 'Declined' }

const pad = (n: number): string => String(n).padStart(2, '0')

/** The calendar day ("2026-12-09") an instant falls on in a time zone. */
const dayKey = (iso: string, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso))
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const parseMonth = (value: string | undefined, fallback: string): { year: number; month: number } => {
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? '') ?? /^(\d{4})-(\d{2})/.exec(fallback)
  const year = Number(m?.[1] ?? new Date().getUTCFullYear())
  const month = Math.min(12, Math.max(1, Number(m?.[2] ?? 1)))
  return { year, month }
}

type Upcoming = { id: number | string; title: string; slug: string; startDate: string; summary: string; venue: string; external: string; limited: boolean }

/** Published upcoming events this member may see (the visibility rules apply: everyone, signed-in accounts, or their membership levels). */
const upcomingForMember = async (engine: Awaited<ReturnType<typeof requireCustomer>>['engine'], viewer: Awaited<ReturnType<typeof memberViewer>>): Promise<Upcoming[]> => {
  try {
    const { docs } = (await engine.find({
      collection: 'events',
      where: { and: [{ _status: { equals: 'published' } }, { startDate: { greater_than_equal: new Date().toISOString() } }] },
      sort: 'startDate',
      limit: 30,
      depth: 0,
      overrideAccess: true,
    })) as unknown as { docs: Array<{ id: number | string; title?: string; slug?: string; startDate?: string; summary?: string; trashedAt?: string | null; memberDetail?: string | null; externalRegistrationUrl?: string | null; location?: { venueName?: string | null; address?: string | null } }> }
    const visible = await excludeProtected('events', docs.filter((d) => !d.trashedAt && d.slug && d.title && d.startDate) as never, viewer as never) as unknown as typeof docs
    return visible.map((d) => {
      const limited = d.memberDetail === 'limited'
      return {
        id: d.id,
        title: d.title ?? '',
        slug: d.slug ?? '',
        startDate: d.startDate ?? '',
        summary: d.summary ?? '',
        venue: [d.location?.venueName, limited ? '' : d.location?.address].filter(Boolean).join(', '),
        external: d.externalRegistrationUrl ?? '',
        limited,
      }
    })
  } catch {
    return []
  }
}

type Cell = { id: string; title: string; href: string | null; pending: boolean }

export const EventsScreen: React.FC<{ month?: string }> = async ({ month }) => {
  const { engine, user } = await requireCustomer('/account/events')
  const maySubmit = await canSubmitEvents(engine, user)
  const details = await loadSiteDetails()
  const timeZone = details.timezone
  const today = dayKey(new Date().toISOString(), timeZone)
  const { year, month: monthNumber } = parseMonth(month, today)

  const gridStart = new Date(Date.UTC(year, monthNumber - 1, 1))
  gridStart.setUTCDate(1 - gridStart.getUTCDay())
  const gridEnd = new Date(gridStart)
  gridEnd.setUTCDate(gridEnd.getUTCDate() + 42)
  // Pad the query a day each side so the site time zone cannot drop an edge event.
  const from = new Date(gridStart.getTime() - 86_400_000).toISOString()
  const to = new Date(gridEnd.getTime() + 86_400_000).toISOString()

  const viewer = await memberViewer()
  const [publicEvents, mine, upcoming] = await Promise.all([
    loadCalendarEvents({ from, to, rules: [], fallback: { category: 'Event', color: '' }, viewer }),
    eventsForMember(engine, user),
    upcomingForMember(engine, viewer),
  ])

  const byDay = new Map<string, Cell[]>()
  const add = (iso: string, cell: Cell): void => {
    const key = dayKey(iso, timeZone)
    byDay.set(key, [...(byDay.get(key) ?? []), cell])
  }
  const mineIds = new Set(mine.map((e) => String(e.id)))
  for (const e of publicEvents) if (!mineIds.has(e.id)) add(e.start, { id: e.id, title: e.title, href: `/events/${e.slug}`, pending: false })
  for (const e of mine) add(e.startDate, { id: String(e.id), title: e.title, href: e.published && e.slug ? `/events/${e.slug}` : null, pending: !e.published })

  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart)
    d.setUTCDate(d.getUTCDate() + i)
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  })
  const prev = new Date(Date.UTC(year, monthNumber - 2, 1))
  const next = new Date(Date.UTC(year, monthNumber, 1))
  const monthParam = (d: Date): string => `/account/events?month=${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
  const title = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, monthNumber - 1, 1)))

  return (
    <AccountShell title={'Events'} current="/account/events">
      <section className="account-section">
        <h2>Calendar</h2>
        <div className="member-cal__bar">
          <Link href={monthParam(prev)} className="btn btn--ghost" aria-label="Previous month">&lsaquo;</Link>
          <strong>{title}</strong>
          <Link href={monthParam(next)} className="btn btn--ghost" aria-label="Next month">&rsaquo;</Link>
        </div>
        <div className="member-cal" role="grid" aria-label={title}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="member-cal__dow" role="columnheader">{d}</div>
          ))}
          {days.map((key) => {
            const inMonth = Number(key.slice(5, 7)) === monthNumber
            const cells = byDay.get(key) ?? []
            return (
              <div key={key} role="gridcell" className={`member-cal__day${inMonth ? '' : ' member-cal__day--out'}${key === today ? ' member-cal__day--today' : ''}`}>
                <span className="member-cal__num">{Number(key.slice(8))}</span>
                {cells.slice(0, 3).map((cell) =>
                  cell.href ? (
                    <Link key={cell.id} href={cell.href} className="member-cal__ev">{cell.title}</Link>
                  ) : (
                    <span key={cell.id} className="member-cal__ev member-cal__ev--pending" title="Only you can see this event until it is published">{cell.title}</span>
                  ),
                )}
                {cells.length > 3 ? <span className="member-cal__more">+{cells.length - 3} more</span> : null}
              </div>
            )
          })}
        </div>
      </section>

      <section className="account-section">
        <h2>Upcoming events</h2>
        {upcoming.length === 0 ? (
          <p className="account-empty">No upcoming events right now.</p>
        ) : (
          upcoming.map((e) => (
            <article className="account-card" key={e.id}>
              <h3>{e.title}</h3>
              <p>{formatDateTime(e.startDate, details)}</p>
              {e.venue ? <p>{e.venue}</p> : null}
              {e.summary ? <p>{e.summary}</p> : null}
              <div className="account-card__actions">
                <Link className="btn btn--ghost" href={`/events/${e.slug}#register`}>Details and register</Link>
              </div>
            </article>
          ))
        )}
      </section>

      {maySubmit ? (
        <section className="account-section">
          <SubmitEventDialog>
            <MemberEventForm />
          </SubmitEventDialog>
        </section>
      ) : null}

      <section className="account-section">
        <h2>Your submitted events</h2>
        {mine.length === 0 ? (
          <p className="account-empty">You have not submitted any events yet.</p>
        ) : (
          mine.map((e) => (
            <article className="account-card" key={e.id}>
              <h3>
                {e.published && e.slug ? <Link href={`/events/${e.slug}`}>{e.title}</Link> : e.title}{' '}
                <span className={`member-status member-status--${e.status}`}>{STATUS_LABEL[e.status]}</span>
              </h3>
              <p>{formatDateTime(e.startDate, details)}</p>
              {e.venueName || e.address ? <p>{[e.venueName, e.address].filter(Boolean).join(', ')}</p> : null}
              <p className="account-note">{e.published ? 'Published on the public calendar with limited details.' : e.status === 'declined' ? 'This event was not approved.' : 'Visible only to you until it is published.'}</p>
            </article>
          ))
        )}
      </section>
    </AccountShell>
  )
}
