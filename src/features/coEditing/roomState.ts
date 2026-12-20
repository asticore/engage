/**
 * Co-editing room state (pure, no I/O). One room per document. The Durable Object keeps one of these in
 * memory; tests drive it directly.
 *
 * A room holds who is in the document (presence, with the block each person has selected) and a short log of
 * events (block edits and "saved" notices) that the other editors poll for. The room never writes the
 * document: saving stays a single writer through the normal save path.
 */

import type { BlockOp } from './blockSync'

/** A member that has not been heard from for this long is dropped from the list. */
export const MEMBER_TTL_MS = 45_000
/** Events kept in the log. A client further behind than this must resync. */
export const MAX_EVENTS = 500
/** Largest accepted batch of ops in one push (a bigger batch is dropped, the sender resyncs). */
export const MAX_OPS_PER_PUSH = 200
/** How long a person an admin removed is kept out of the page. */
export const KICK_BAN_MS = 10 * 60_000
/** Idle timeouts an admin can pick, in minutes (0 = never). */
export const IDLE_CHOICES_MIN = [0, 5, 15, 30, 60]
const MAX_IDLE_MS = 24 * 60 * 60_000
const MAX_REMOVED = 200

const PALETTE = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#dc2626', '#0891b2', '#65a30d']

export type Member = {
  clientId: string
  userId: number | string
  label: string
  /** The person's profile picture address, when they have one (the badge falls back to initials). */
  photo?: string
  color: string
  /** The block key this person has selected in the visual editor, or null. */
  selected: string | null
  seen: number
  /** The last time this person edited, saved, selected a block or joined (a quiet poll does not count). */
  active: number
}

export type RoomEvent =
  | { seq: number; clientId: string; kind: 'ops'; ops: BlockOp[] }
  | { seq: number; clientId: string; kind: 'saved'; updatedAt: string }

export type RoomState = {
  /** Changes when the room is created fresh (the Durable Object was evicted), so clients know the log restarted. */
  epoch: string
  seq: number
  members: Record<string, Member>
  events: RoomEvent[]
  /** Bumped whenever who is in the room, or what they have selected, changes. Lets a waiting poll answer at once. */
  pv: number
  /** Remove people who stop editing for this long (milliseconds). 0 = never. Set by an admin for this page. */
  idleMs: number
  /** People an admin removed (user id to the time they may come back). */
  banned: Record<string, number>
  /** Windows that were removed, so their next poll tells them why. */
  removed: Record<string, 'kicked' | 'idle'>
}

export type PublicMember = Omit<Member, 'seen' | 'active'>

export type PollResult = {
  epoch: string
  seq: number
  members: PublicMember[]
  events: RoomEvent[]
  /** The presence version (see RoomState.pv). */
  pv: number
  /** True when `since` is older than the log (or from another epoch): reload the document to catch up. */
  resync: boolean
  /** The idle timeout for this page in milliseconds (0 = never). */
  idleMs: number
  /** Set when this window was removed from the page. */
  removed?: 'kicked' | 'idle'
}

export function createRoom(epoch: string): RoomState {
  return { epoch, seq: 0, members: {}, events: [], pv: 0, idleMs: 0, banned: {}, removed: {} }
}

export function colorFor(userId: number | string): string {
  const text = String(userId)
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

/** Only a site path or an https address is kept, so a badge can never carry a script address. */
function cleanPhoto(photo: string): string {
  const url = String(photo).slice(0, 500)
  return url.startsWith('/') && !url.startsWith('//') ? url : /^https:\/\//i.test(url) ? url : ''
}

function cleanLabel(label: string): string {
  return String(label || 'Someone').slice(0, 120)
}

function markRemoved(state: RoomState, clientId: string, why: 'kicked' | 'idle'): void {
  state.removed[clientId] = why
  const ids = Object.keys(state.removed)
  if (ids.length > MAX_REMOVED) for (const id of ids.slice(0, ids.length - MAX_REMOVED)) delete state.removed[id]
}

export function pruneMembers(state: RoomState, now: number): void {
  for (const [id, member] of Object.entries(state.members)) {
    if (now - member.seen > MEMBER_TTL_MS) {
      delete state.members[id]
      state.pv += 1
    } else if (state.idleMs > 0 && now - member.active > state.idleMs) {
      delete state.members[id]
      markRemoved(state, id, 'idle')
      state.pv += 1
    }
  }
}

/** True while an admin's removal keeps this person out of the page. */
export function isBanned(state: RoomState, userId: number | string, now: number): boolean {
  const until = state.banned[String(userId)]
  if (until === undefined) return false
  if (until <= now) {
    delete state.banned[String(userId)]
    return false
  }
  return true
}

/** Admin: removes a person (every window of theirs) and keeps them out for KICK_BAN_MS. Returns how many windows were removed. */
export function kickMember(state: RoomState, clientId: string, now: number): number {
  const target = state.members[clientId]
  if (!target) return 0
  const userId = String(target.userId)
  state.banned[userId] = now + KICK_BAN_MS
  let count = 0
  for (const [id, member] of Object.entries(state.members)) {
    if (String(member.userId) !== userId) continue
    delete state.members[id]
    markRemoved(state, id, 'kicked')
    count += 1
  }
  state.pv += 1
  return count
}

/** Admin: sets how long someone may be quiet before being removed. Only the offered choices (in minutes) are kept. */
export function setIdleLimit(state: RoomState, minutes: number): void {
  const m = IDLE_CHOICES_MIN.includes(minutes) ? minutes : 0
  state.idleMs = Math.min(m * 60_000, MAX_IDLE_MS)
  state.pv += 1
}

/** Adds a person. Returns false when they were removed by an admin and are still kept out. */
export function joinRoom(state: RoomState, who: { clientId: string; userId: number | string; label: string; photo?: string }, now: number): boolean {
  if (state.removed[who.clientId] !== undefined) return false
  if (isBanned(state, who.userId, now)) {
    markRemoved(state, who.clientId, 'kicked')
    return false
  }
  state.members[who.clientId] = {
    clientId: who.clientId,
    userId: who.userId,
    label: cleanLabel(who.label),
    ...(who.photo ? { photo: cleanPhoto(who.photo) } : {}),
    color: colorFor(who.userId),
    selected: null,
    seen: now,
    active: now,
  }
  state.pv += 1
  return true
}

export function leaveRoom(state: RoomState, clientId: string): void {
  if (state.members[clientId]) state.pv += 1
  delete state.members[clientId]
}

/** Refreshes a member (heartbeat). Re-adds the member if the room was evicted and re-created. */
export function touchMember(
  state: RoomState,
  who: { clientId: string; userId: number | string; label: string; photo?: string },
  now: number,
  selected?: string | null,
): boolean {
  const existing = state.members[who.clientId]
  if (!existing && !joinRoom(state, who, now)) return false
  const member = state.members[who.clientId]
  member.seen = now
  if (selected !== undefined) {
    const next = selected === null ? null : String(selected).slice(0, 200)
    if (next !== member.selected) {
      state.pv += 1
      member.active = now
    }
    member.selected = next
  }
  return true
}

/** Marks real editing (not a quiet poll) so the idle timeout does not remove someone who is working. */
export function markActive(state: RoomState, clientId: string, now: number): void {
  const member = state.members[clientId]
  if (member) member.active = now
}

type NewEvent = { clientId: string; kind: 'ops'; ops: BlockOp[] } | { clientId: string; kind: 'saved'; updatedAt: string }

function push(state: RoomState, event: NewEvent): void {
  state.seq += 1
  state.events.push({ ...event, seq: state.seq } as RoomEvent)
  if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS)
}

/** Records a batch of block edits from one editor. Returns false when the batch is refused. */
export function pushOps(state: RoomState, clientId: string, ops: BlockOp[]): boolean {
  if (!Array.isArray(ops) || ops.length === 0 || ops.length > MAX_OPS_PER_PUSH) return false
  push(state, { clientId, kind: 'ops', ops })
  return true
}

export function pushSaved(state: RoomState, clientId: string, updatedAt: string): void {
  push(state, { clientId, kind: 'saved', updatedAt: String(updatedAt).slice(0, 64) })
}

export function pollRoom(state: RoomState, clientId: string, since: number, epoch: string | undefined, now: number): PollResult {
  pruneMembers(state, now)
  const oldest = state.events.length > 0 ? state.events[0].seq : state.seq + 1
  const sameEpoch = epoch === undefined || epoch === state.epoch
  const resync = !sameEpoch || (since < state.seq && since < oldest - 1)
  const events = resync ? [] : state.events.filter((e) => e.seq > since && e.clientId !== clientId)
  const members = Object.values(state.members).map(({ seen: _seen, active: _active, ...rest }) => rest)
  const removed = state.removed[clientId]
  return { epoch: state.epoch, seq: state.seq, members, events, pv: state.pv, resync, idleMs: state.idleMs, ...(removed ? { removed } : {}) }
}
