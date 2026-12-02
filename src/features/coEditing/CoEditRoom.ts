/**
 * Durable Object: one co-editing room per document (named `<collection>:<id>`).
 *
 * Plain HTTP, no WebSocket: editors POST to the admin API, which forwards here. The room lives in memory
 * only; if Cloudflare evicts it the epoch changes and every editor is told to reload the document, so the
 * worst case is a reload, never lost saved data (the room never writes the document).
 */

import { createRoom, joinRoom, leaveRoom, pollRoom, pushOps, pushSaved, touchMember, type RoomState } from './roomState'
import type { BlockOp } from './blockSync'

export type RoomRequest = {
  action: 'join' | 'poll' | 'leave' | 'ops' | 'saved'
  clientId: string
  userId: number | string
  label: string
  since?: number
  epoch?: string
  selected?: string | null
  ops?: BlockOp[]
  updatedAt?: string
}

export class CoEditRoom {
  private state: RoomState = createRoom(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`)

  constructor(_ctx?: unknown, _env?: unknown) {}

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
    const who = { clientId: body.clientId, userId: body.userId, label: body.label }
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
    return Response.json(pollRoom(this.state, body.clientId, body.action === 'join' ? this.state.seq : (body.since ?? 0), body.action === 'join' ? undefined : body.epoch, now))
  }
}
