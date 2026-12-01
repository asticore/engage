// @vitest-environment node
// 34c2: event Category, Tags and Time zone, the calendar embed page's frame rules and bookings as a calendar source.
import { describe, expect, it } from 'vitest'

import { Events } from '@/collections/Events'
import { bookingsToCalEvents } from '@/features/calendar/feed'
import { calendarElementProps } from '@/features/calendar/embedProps'
import { eventsOnDay, resolveCategory, resolveTags, type CalEvent } from '@/features/calendar/model'
import { EVENT_TIME_ZONE_LIST } from '@/features/editScreens/timeZone'
import { calendarEmbedOrigins, decideCalendarEmbedFrame, embedPathKey, isCalendarEmbedPath } from '@/features/forms/embedFrame'
import { parseResourceInput } from '@/features/bookings/logic'

const fallback = { category: 'Events', color: '#2e3192' }
const rules = [{ keyword: 'jazz', category: 'Music', color: '#ff0000' }]

describe('event category and tags', () => {
  it('uses the field when it is set, with the colour of a rule of that name', () => {
    expect(resolveCategory('Music', 'Quiet night', '', rules, fallback)).toEqual({ category: 'Music', color: '#ff0000' })
    expect(resolveCategory('Workshop', 'Jazz night', '', rules, fallback)).toEqual({ category: 'Workshop', color: '#2e3192' })
  })
  it('falls back to the keyword rules when the field is empty', () => {
    expect(resolveCategory('', 'Jazz night', '', rules, fallback)).toEqual({ category: 'Music', color: '#ff0000' })
    expect(resolveCategory(null, 'Plain', '', rules, fallback)).toEqual(fallback)
  })
  it('uses the tags set, and #hashtags only when there are none', () => {
    expect(resolveTags([{ name: ' Live ' }, { name: '#Jazz' }, { name: '' }], 'x #other')).toEqual(['live', 'jazz'])
    expect(resolveTags([], 'Night #Jazz #live')).toEqual(['jazz', 'live'])
    expect(resolveTags(undefined, 'none')).toEqual([])
  })
  it('has the three fields on the Events collection', () => {
    const names = Events.fields.map((f) => ('name' in f ? f.name : ''))
    expect(names).toEqual(expect.arrayContaining(['category', 'tags', 'timeZone']))
    expect(EVENT_TIME_ZONE_LIST).toContain('Australia/Sydney')
  })
})

describe('event time zone', () => {
  const ev = (over: Partial<CalEvent>): CalEvent => ({ id: '1', slug: 'a', title: 'A', start: '2026-11-10T23:00:00Z', end: '2026-11-10T23:30:00Z', summary: '', venue: '', online: false, image: '', paid: false, category: 'c', color: '', tags: [], ...over })
  it('puts the event on the day it falls in its own zone', () => {
    const list = [ev({ timeZone: 'Australia/Sydney' })]
    expect(eventsOnDay(list, '2026-11-11', 'UTC')).toHaveLength(1)
    expect(eventsOnDay(list, '2026-11-10', 'UTC')).toHaveLength(0)
    expect(eventsOnDay([ev({})], '2026-11-10', 'UTC')).toHaveLength(1)
  })
})

describe('calendar embed page', () => {
  it('only the calendar address is the calendar embed path, and it is not a form embed key', () => {
    expect(isCalendarEmbedPath('/embed/calendar')).toBe(true)
    expect(isCalendarEmbedPath('/embed/calendar/')).toBe(true)
    expect(isCalendarEmbedPath('/embed/calendar/x')).toBe(false)
    expect(embedPathKey('/embed/calendar')).toBeNull()
  })
  it('sends frame-ancestors for the listed sites only and nothing when the list is empty', () => {
    const decision = decideCalendarEmbedFrame('https://partner.example\nother.example')
    expect(decision.frameable).toBe(true)
    if (decision.frameable) {
      expect(decision.contentSecurityPolicy).toContain('https://partner.example')
      expect(decision.contentSecurityPolicy).toContain('https://other.example')
      expect(decision.contentSecurityPolicy).not.toContain('evil')
    }
    expect(decideCalendarEmbedFrame('')).toEqual({ frameable: false })
    expect(decideCalendarEmbedFrame(null)).toEqual({ frameable: false })
    expect(calendarEmbedOrigins('a.example, https://a.example')).toEqual(['https://a.example'])
  })
  it('reads the page options from the address and ignores bad ones', () => {
    expect(calendarElementProps({ view: 'week', bookings: '1', hours: '24', tz: 'Europe/Paris' })).toMatchObject({ defaultView: 'week', showBookings: true, hours: '24', timeZone: 'Europe/Paris' })
    expect(calendarElementProps({ view: 'x', tz: '<script>' })).toMatchObject({ defaultView: 'month', showBookings: false, timeZone: '' })
  })
})

describe('bookings as a calendar source', () => {
  const resources = [{ id: 1, title: 'Dr Lee', timeZone: 'Australia/Sydney', isPublic: true }, { id: 2, title: 'Private room', timeZone: 'UTC', isPublic: false }]
  const types = [{ id: 10, title: 'Check-up', privateDetails: false }, { id: 11, title: 'Therapy', privateDetails: true }]
  const row = (id: number, typeId: number, resourceId: number) => ({ id, typeId, resourceId, startAt: '2026-11-10T01:00:00Z', endAt: '2026-11-10T01:30:00Z', customerName: 'Jane Customer', customerEmail: 'jane@example.com', customerPhone: '0400', notes: 'secret' })
  it('returns only title, time and resource name, never customer details', () => {
    const events = bookingsToCalEvents([row(1, 10, 1), row(2, 11, 1)], resources, types, { color: '#000' })
    expect(events.map((e) => e.title)).toEqual(['Check-up', 'Booked'])
    expect(events[0]).toMatchObject({ summary: 'Dr Lee', start: '2026-11-10T01:00:00Z', source: 'booking', timeZone: 'Australia/Sydney' })
    const text = JSON.stringify(events)
    for (const secret of ['Jane', 'jane@example.com', '0400', 'secret']) expect(text).not.toContain(secret)
  })
  it('skips bookings of resources that are not public', () => {
    expect(bookingsToCalEvents([row(3, 10, 2)], resources, types, { color: '#000' })).toEqual([])
  })
  it('reads the public flag when saving a resource', () => {
    expect(parseResourceInput({ title: 'X', isPublic: true })).toMatchObject({ ok: true, value: { isPublic: true } })
    const plain = parseResourceInput({ title: 'X' })
    expect(plain.ok && 'isPublic' in plain.value).toBe(false)
  })
})
