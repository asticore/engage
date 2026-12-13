import type { Engine } from '@/engine'

import type { AccountUser } from './session'

/**
 * Member event portal: events a signed-in member submits from their account.
 *
 * A submission is an ordinary `events` row written as a draft with `submissionStatus` "pending", so it shows up in the
 * Events list in the admin portal (not the forms inbox). The member id comes from the session, never the form. The
 * admin then publishes it (public, limited fields unless Public detail is Full), keeps it as a draft that only the
 * member sees, or both. Contact details live in admin-only fields and never reach the public site.
 */

export const EVENTS_SLUG = 'events'

export type KeyDocument = { id: string; title: string; description: string; href: string; fileName: string; category: string }
export type Newsletter = { id: string; title: string; issue: string; description: string; href: string; fileName: string }
export type CommunityBusiness = { id: string; name: string; category: string; description: string; website: string; phone: string; email: string; address: string }

export type PortalSettings = { eventsOnly: boolean; documents: KeyDocument[]; newsletters: Newsletter[]; businesses: CommunityBusiness[] }

const NONE: PortalSettings = { eventsOnly: false, documents: [], newsletters: [], businesses: [] }

type FileRef = { url?: string | null; filename?: string | null } | number | null | undefined
const fileOf = (file: FileRef): { url?: string | null; filename?: string | null } | null => (file && typeof file === 'object' ? file : null)
const linkOf = (file: FileRef, url: string | null | undefined): string => (fileOf(file)?.url ?? '') || (url ?? '')
const isLink = (href: string): boolean => /^(https?:\/\/|\/)/i.test(href)
const web = (value: string | null | undefined): string => (value && /^https?:\/\//i.test(value.trim()) ? value.trim() : '')

/**
 * The Members settings the account area reads: "Account area shows events only" and the Helpful documents, Old newsletters
 * and Community businesses lists. Any read failure gives the defaults (full account area, no lists) so a fault never hides pages.
 */
export const portalSettings = async (): Promise<PortalSettings> => {
  try {
    const { getEngine } = await import('@/lib/engine')
    const doc = (await (await getEngine()).findGlobal({ slug: 'member-settings', depth: 1, overrideAccess: true })) as {
      accountEventsOnly?: boolean | null
      keyDocuments?: Array<{ id?: string; title?: string | null; category?: string | null; description?: string | null; url?: string | null; file?: FileRef }> | null
      newsletters?: Array<{ id?: string; title?: string | null; issueDate?: string | null; description?: string | null; url?: string | null; file?: FileRef }> | null
      businesses?: Array<{ id?: string; name?: string | null; category?: string | null; description?: string | null; website?: string | null; phone?: string | null; email?: string | null; address?: string | null }> | null
    } | null
    const documents: KeyDocument[] = []
    for (const [i, row] of (doc?.keyDocuments ?? []).entries()) {
      const href = linkOf(row.file, row.url)
      if (!row.title || !isLink(href)) continue
      documents.push({ id: row.id ?? String(i), title: row.title, description: row.description ?? '', href, fileName: fileOf(row.file)?.filename ?? '', category: row.category?.trim() ?? '' })
    }
    const newsletters: Newsletter[] = []
    for (const [i, row] of (doc?.newsletters ?? []).entries()) {
      const href = linkOf(row.file, row.url)
      if (!row.title || !isLink(href)) continue
      newsletters.push({ id: row.id ?? String(i), title: row.title, issue: row.issueDate?.trim() ?? '', description: row.description ?? '', href, fileName: fileOf(row.file)?.filename ?? '' })
    }
    const businesses: CommunityBusiness[] = []
    for (const [i, row] of (doc?.businesses ?? []).entries()) {
      if (!row.name) continue
      businesses.push({
        id: row.id ?? String(i), name: row.name, category: row.category?.trim() ?? '', description: row.description ?? '',
        website: web(row.website), phone: row.phone?.trim() ?? '', email: row.email?.trim() ?? '', address: row.address?.trim() ?? '',
      })
    }
    return { eventsOnly: doc?.accountEventsOnly === true, documents, newsletters, businesses }
  } catch {
    return NONE
  }
}

/** The Members setting "Account area shows events only". */
export const accountEventsOnly = async (): Promise<boolean> => (await portalSettings()).eventsOnly

/** Who is looking, for the visibility rules (signed-in accounts, roles, membership levels). Null viewer user means signed out. */
export const memberViewer = async (): Promise<{ user: AccountUser | null; getEngine: () => Promise<never> }> => {
  const { accountContext } = await import('./session')
  const context = await accountContext().catch((): null => null)
  return {
    user: context?.user ?? null,
    getEngine: async () => (await (await import('@/lib/engine')).getEngine()) as never,
  }
}

const MAX_PENDING = 10

export type MemberEventInput = {
  title: string
  startDate: string
  endDate: string
  venueName: string
  address: string
  isOnline: boolean
  summary: string
  contactEmail: string
  contactPhone: string
}

export type MemberEventOutcome = { ok: true; id: number | string } | { ok: false; message: string }

const clip = (value: string, max: number): string => value.trim().slice(0, max)

export const sanitiseMemberEvent = (form: FormData): MemberEventInput => {
  const get = (name: string): string => {
    const value = form.get(name)
    return typeof value === 'string' ? value : ''
  }
  return {
    title: clip(get('title'), 200),
    startDate: get('startDate').trim(),
    endDate: get('endDate').trim(),
    venueName: clip(get('venueName'), 200),
    address: clip(get('address'), 300),
    isOnline: get('isOnline') === 'on',
    summary: clip(get('summary'), 2000),
    contactEmail: clip(get('contactEmail'), 200),
    contactPhone: clip(get('contactPhone'), 60),
  }
}

const offsetMs = (at: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(at))
  const n = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - Math.floor(at / 1000) * 1000
}

/** A `datetime-local` value ("2026-12-09T18:30", read in the site time zone) or an ISO instant, as an ISO string, or null. */
export const toIso = (value: string, timeZone = 'UTC'): string | null => {
  if (!value) return null
  if (/(?:Z|[+-]\d\d:?\d\d)$/.test(value)) {
    const exact = new Date(value)
    return Number.isNaN(exact.getTime()) ? null : exact.toISOString()
  }
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(value)
  if (!m) return null
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]))
  try {
    let at = wall - offsetMs(wall, timeZone)
    at = wall - offsetMs(at, timeZone)
    const date = new Date(at)
    return Number.isNaN(date.getTime()) ? null : date.toISOString()
  } catch {
    return null
  }
}

export const memberEventProblem = (input: MemberEventInput, timeZone = 'UTC'): string | null => {
  if (!input.title) return 'Add a title for the event.'
  const start = toIso(input.startDate, timeZone)
  if (!start) return 'Choose when the event starts.'
  if (input.endDate) {
    const end = toIso(input.endDate, timeZone)
    if (!end) return 'The end time is not a valid date.'
    if (end < start) return 'The event cannot end before it starts.'
  }
  if (input.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail)) return 'The contact email is not valid.'
  return null
}

const slugOf = (title: string): string => {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'event'}-${Math.random().toString(36).slice(2, 7)}`
}

export const createMemberEvent = async (engine: Engine, user: AccountUser, input: MemberEventInput, timeZone = 'UTC'): Promise<MemberEventOutcome> => {
  const problem = memberEventProblem(input, timeZone)
  if (problem) return { ok: false, message: problem }
  const pending = await engine
    .find({ collection: EVENTS_SLUG, where: { and: [{ submittedById: { equals: user.id } }, { submissionStatus: { equals: 'pending' } }] }, limit: 1, depth: 0, overrideAccess: true })
    .then((r) => (r as unknown as { totalDocs?: number }).totalDocs ?? 0, (): number => 0)
  if (pending >= MAX_PENDING) return { ok: false, message: `You already have ${MAX_PENDING} events waiting for review. Wait for some to be approved first.` }
  const name = typeof (user as { name?: unknown }).name === 'string' ? ((user as { name?: string }).name ?? '') : ''
  try {
    const created = (await engine.create({
      collection: EVENTS_SLUG,
      data: {
        title: input.title,
        slug: slugOf(input.title),
        startDate: toIso(input.startDate, timeZone),
        endDate: input.endDate ? toIso(input.endDate, timeZone) : null,
        summary: input.summary,
        location: { venueName: input.venueName, address: input.address, isOnline: input.isOnline },
        eventType: 'free',
        _status: 'draft',
        submissionStatus: 'pending',
        showInAccount: true,
        publicDetail: 'limited',
        submittedById: user.id,
        submitterName: name || (typeof user.email === 'string' ? user.email : ''),
        contactEmail: input.contactEmail || (typeof user.email === 'string' ? user.email : ''),
        contactPhone: input.contactPhone,
      } as never,
      draft: true,
      // Members cannot create events through the collection's own rule. This is the one write that is allowed,
      // and only with the fields above, the owner taken from the session.
      overrideAccess: true,
    })) as unknown as { id: number | string }
    return { ok: true, id: created.id }
  } catch {
    return { ok: false, message: 'That event could not be sent. Check the details and try again.' }
  }
}

export type MemberEvent = {
  id: number | string
  title: string
  slug: string | null
  startDate: string
  endDate: string | null
  venueName: string
  address: string
  summary: string
  status: 'pending' | 'approved' | 'declined'
  published: boolean
}

type Row = {
  id: number | string
  title?: string | null
  slug?: string | null
  startDate?: string | null
  endDate?: string | null
  summary?: string | null
  location?: { venueName?: string | null; address?: string | null } | null
  submissionStatus?: string | null
  showInAccount?: boolean | null
  _status?: string | null
  trashedAt?: string | null
}

/** The signed-in member's own submissions (hidden ones excluded), soonest first. Never throws. */
export const eventsForMember = async (engine: Engine, user: AccountUser): Promise<MemberEvent[]> => {
  try {
    const { docs } = (await engine.find({
      collection: EVENTS_SLUG,
      where: { submittedById: { equals: user.id } },
      sort: 'startDate',
      limit: 200,
      depth: 0,
      overrideAccess: true,
    })) as unknown as { docs: Row[] }
    return docs
      .filter((row) => row.showInAccount !== false && !row.trashedAt && row.title && row.startDate)
      .map((row) => ({
        id: row.id,
        title: row.title ?? '',
        slug: row.slug ?? null,
        startDate: row.startDate ?? '',
        endDate: row.endDate ?? null,
        venueName: row.location?.venueName ?? '',
        address: row.location?.address ?? '',
        summary: row.summary ?? '',
        status: row.submissionStatus === 'approved' || row.submissionStatus === 'declined' ? row.submissionStatus : 'pending',
        published: row._status === 'published',
      }))
  } catch {
    return []
  }
}
