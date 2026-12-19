/**
 * Durable Object: one co-editing room per document (named `<collection>:<id>`).
 *
 * Plain HTTP, no WebSocket: editors POST to the admin API, which forwards here. A poll with `wait: true` is held
 * open until something changes (an edit, a save, someone joining, leaving or selecting a block) or WAIT_MS passes,
 * so an edit reaches the other editors at once and an idle page makes one quiet request every WAIT_MS instead of
 * one every few seconds. The room lives in memory only; if Cloudflare evicts it the epoch changes and every editor is told to reload the document, so the
 * worst case is a reload, never lost saved data (the room never writes the document).
 */

import { createRoom, joinRoom, leaveRoom, pollRoom, pushOps, pushSaved, touchMember, type RoomState } from './roomState'
import type { BlockOp } from './blockSync'

export type RoomRequest = {
  action: 'join' | 'poll' | 'leave' | 'ops' | 'saved'
  clientId: string
  userId: number | string
  label: string
  photo?: string
  since?: number
  epoch?: string
  /** Hold the poll open until something changes (long poll). */
  wait?: boolean
  /** The presence version the client already has (see RoomState.pv). */
  pv?: number
  selected?: string | null
  ops?: BlockOp[]
  updatedAt?: string
}

/** How long a waiting poll is held. Shorter than the member timeout so a waiting editor also counts as present. */
export const WAIT_MS = 20_000

export class CoEditRoom {
  private waiters = new Set<() => void>()
  private state: RoomState = createRoom(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`)

  constructor(_ctx?: unknown, _env?: unknown) {}

  /** Wakes every held poll so it answers with what changed. */
  private notify(): void {
    for (const wake of [...this.waiters]) wake()
  }

  private hold(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer)
        this.waiters.delete(done)
        resolve()
      }
      const timer = setTimeout(done, ms)
      this.waiters.add(done)
    })
  }

  async fetch(request: Request): Promise<Response> {
    let body: RoomRequest
    try {
      body = (await request.json()) as RoomRequest
    } catch {
      return Response.json({ error: 'bad_request' }, { status: 400 })
    }
    if (!body || typeof body.clientId !== 'string' || !body.clientId || body.clientId.length > 80) {
      return Response.json({ error: 'bad_request' }, { status: 400 })
    }
    const now = Date.now()
    const before = `${this.state.seq}:${this.state.pv}`
    const who = { clientId: body.clientId, userId: body.userId, label: body.label, photo: body.photo }
    switch (body.action) {
      case 'join':
        joinRoom(this.state, who, now)
        break
      case 'leave':
        leaveRoom(this.state, body.clientId)
        break
      case 'ops':
        touchMember(this.state, who, now)
        if (!pushOps(this.state, body.clientId, body.ops ?? [])) return Response.json({ error: 'refused' }, { status: 413 })
        break
      case 'saved':
        touchMember(this.state, who, now)
        if (typeof body.updatedAt === 'string') pushSaved(this.state, body.clientId, body.updatedAt)
        break
      case 'poll':
        touchMember(this.state, who, now, body.selected)
        break
      default:
        return Response.json({ error: 'bad_request' }, { status: 400 })
    }
    // Wake held polls only when something they would report has changed (not on every heartbeat).
    if (`${this.state.seq}:${this.state.pv}` !== before) this.notify()
    if (body.action === 'poll' && body.wait === true) {
      const since = body.since ?? 0
      const caughtUp = () => this.state.seq <= since && (body.pv === undefined || body.pv === this.state.pv) && (body.epoch === undefined || body.epoch === this.state.epoch)
      if (caughtUp()) await this.hold(WAIT_MS)
      // The member kept this poll open, so it is still here.
      touchMember(this.state, who, Date.now())
    }
    const answeredAt = Date.now()
    return Response.json(pollRoom(this.state, body.clientId, body.action === 'join' ? this.state.seq : (body.since ?? 0), body.action === 'join' ? undefined : body.epoch, answeredAt))
  }
}
