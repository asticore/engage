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
}

export type PublicMember = Omit<Member, 'seen'>

export type PollResult = {
  epoch: string
  seq: number
  members: PublicMember[]
  events: RoomEvent[]
  /** The presence version (see RoomState.pv). */
  pv: number
  /** True when `since` is older than the log (or from another epoch): reload the document to catch up. */
  resync: boolean
}

export function createRoom(epoch: string): RoomState {
  return { epoch, seq: 0, members: {}, events: [], pv: 0 }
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

export function pruneMembers(state: RoomState, now: number): void {
  for (const [id, member] of Object.entries(state.members)) {
    if (now - member.seen > MEMBER_TTL_MS) {
      delete state.members[id]
      state.pv += 1
    }
  }
}

export function joinRoom(state: RoomState, who: { clientId: string; userId: number | string; label: string; photo?: string }, now: number): void {
  state.members[who.clientId] = {
    clientId: who.clientId,
    userId: who.userId,
    label: cleanLabel(who.label),
    ...(who.photo ? { photo: cleanPhoto(who.photo) } : {}),
    color: colorFor(who.userId),
    selected: null,
    seen: now,
  }
  state.pv += 1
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
): void {
  const existing = state.members[who.clientId]
  if (!existing) joinRoom(state, who, now)
  const member = state.members[who.clientId]
  member.seen = now
  if (selected !== undefined) {
    const next = selected === null ? null : String(selected).slice(0, 200)
    if (next !== member.selected) state.pv += 1
    member.selected = next
  }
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
  const members = Object.values(state.members).map(({ seen: _seen, ...rest }) => rest)
  return { epoch: state.epoch, seq: state.seq, members, events, pv: state.pv, resync }
}
