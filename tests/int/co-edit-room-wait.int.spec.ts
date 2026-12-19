import { describe, expect, it } from 'vitest'
import { CoEditRoom, WAIT_MS } from '@/features/coEditing/CoEditRoom'

const post = (room: CoEditRoom, body: Record<string, unknown>) =>
  room.fetch(new Request('https://room.internal/', { method: 'POST', body: JSON.stringify({ userId: 1, label: 'Matt', ...body }) })).then((r) => r.json() as Promise<Record<string, any>>)

describe('CoEditRoom held polls', () => {
  it('answers a held poll as soon as another window edits', async () => {
    const room = new CoEditRoom()
    const a = await post(room, { action: 'join', clientId: 'a' })
    await post(room, { action: 'join', clientId: 'b' })
    const held = post(room, { action: 'poll', clientId: 'a', since: a.seq, epoch: a.epoch, pv: (await post(room, { action: 'poll', clientId: 'a', since: a.seq, epoch: a.epoch })).pv, wait: true })
    let answered = false
    void held.then(() => { answered = true })
    await new Promise((r) => setTimeout(r, 50))
    expect(answered).toBe(false)
    await post(room, { action: 'ops', clientId: 'b', ops: [{ t: 'remove', key: 'x' }] })
    const result = await held
    expect(result.events).toHaveLength(1)
  })

  it('does not wake a held poll for a plain heartbeat', async () => {
    const room = new CoEditRoom()
    const a = await post(room, { action: 'join', clientId: 'a' })
    const state = await post(room, { action: 'poll', clientId: 'a', since: a.seq, epoch: a.epoch })
    const held = post(room, { action: 'poll', clientId: 'a', since: state.seq, epoch: state.epoch, pv: state.pv, wait: true })
    let answered = false
    void held.then(() => { answered = true })
    await post(room, { action: 'poll', clientId: 'a', since: state.seq, epoch: state.epoch })
    await new Promise((r) => setTimeout(r, 50))
    expect(answered).toBe(false)
    expect(WAIT_MS).toBeLessThan(45_000)
    await post(room, { action: 'leave', clientId: 'a' })
    await held
  })
})
