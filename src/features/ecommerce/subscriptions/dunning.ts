import { afterRetry, CLEARED, dueAction, onPaymentFailed, stateOf, type DunningSettings, type DunningState } from '@/features/members/dunning'

import { sendSubscriptionEmail } from './emails'
import { SUBSCRIPTIONS, updateRecord, withHistory, type SubEngine, type SubscriptionRecord } from './records'

/**
 * Failed-payment chasing for shop subscriptions. Same schedule as memberships (Members, Billing: retry days, grace days),
 * decided by the pure rules in members/dunning.ts. Here the effects: write the run onto the record, retry the open invoice,
 * email the customer, and cancel the Stripe subscription when the grace period is over. Every step is safe to repeat.
 */

type DunningStripe = {
  invoices: { list(a: Record<string, unknown>): Promise<{ data: Array<{ id?: string }> }>; pay(id: string): Promise<{ status?: string | null }> }
  subscriptions: { cancel(id: string): Promise<unknown> }
}

const dataOf = (s: DunningState): Record<string, unknown> => ({ dunningStartedAt: s.startedAt, dunningAttempts: s.attempts, dunningNextAt: s.nextAt, graceEndsAt: s.graceEndsAt })

const keepsOwnStatus = (r: SubscriptionRecord): boolean => r.status === 'cancelling' || r.status === 'paused' || r.status === 'cancelled'

/** The retry and grace settings. Shared with memberships so a shop has one failed-payment schedule. */
export async function dunningSettings(engine: SubEngine): Promise<DunningSettings> {
  const { getMemberSettings } = await import('@/features/members/settings')
  return (await getMemberSettings(engine as never)).billing
}

/** A payment failed (webhook). The first failure starts the run and emails; later ones only count. */
export async function startSubscriptionDunning(engine: SubEngine, record: SubscriptionRecord, stripeAttempt: number, settings: DunningSettings, now: Date): Promise<void> {
  const { state, started } = onPaymentFailed(stateOf(record), now, settings, stripeAttempt)
  const iso = now.toISOString()
  await updateRecord(engine, record.id, {
    ...(keepsOwnStatus(record) ? {} : { status: 'past-due' }),
    ...dataOf(state),
    history: withHistory(record, [{ at: iso, text: started ? `A payment failed. Retries on days ${settings.dunningRetryDays.join(', ') || 'none'}; cancelled if unpaid after ${settings.dunningGraceDays} days.` : 'Another payment attempt failed.' }]),
  })
  if (started) await sendSubscriptionEmail('failed', record, { graceEnds: state.graceEndsAt })
}

/** An invoice was paid: the run is over. Emails once if a run was going. */
export async function clearSubscriptionDunning(engine: SubEngine, record: SubscriptionRecord): Promise<boolean> {
  if (!record.dunningStartedAt && !record.graceEndsAt) return false
  await updateRecord(engine, record.id, dataOf(CLEARED))
  await sendSubscriptionEmail('recovered', record)
  return true
}

async function retryInvoice(stripe: DunningStripe, subscriptionId: string): Promise<boolean> {
  try {
    const invoice = (await stripe.invoices.list({ subscription: subscriptionId, status: 'open', limit: 1 })).data[0]
    if (!invoice?.id) return false
    return (await stripe.invoices.pay(invoice.id)).status === 'paid'
  } catch {
    return false
  }
}

export type SubscriptionSweepResult = { checked: number; retried: number; ended: number }

/** The hourly job: retry and remind what is due, cancel what has run out. One record failing never stops the rest. */
export async function sweepSubscriptionDunning(engine: SubEngine, stripe: DunningStripe | null, now = new Date()): Promise<SubscriptionSweepResult> {
  const result: SubscriptionSweepResult = { checked: 0, retried: 0, ended: 0 }
  const { docs } = await engine.find({ collection: SUBSCRIPTIONS, where: { status: { equals: 'past-due' } }, limit: 500, depth: 0, overrideAccess: true }).catch((): { docs: unknown[] } => ({ docs: [] }))
  if (docs.length === 0) return result
  const settings = await dunningSettings(engine)
  const iso = now.toISOString()
  for (const record of docs as SubscriptionRecord[]) {
    result.checked += 1
    try {
      const state = stateOf(record)
      const action = dueAction(state, now)
      if (action === 'end') {
        // Marked cancelled first, so the "subscription deleted" webhook from the cancel below finds it already ended.
        await updateRecord(engine, record.id, { status: 'cancelled', endedAt: iso, cancelledAt: record.cancelledAt ?? iso, ...dataOf(CLEARED), history: withHistory(record, [{ at: iso, text: 'Still unpaid after the grace period. Subscription cancelled.' }]) })
        if (stripe && record.stripeSubscriptionId) await stripe.subscriptions.cancel(record.stripeSubscriptionId).catch((): null => null)
        await sendSubscriptionEmail('cancelled', record)
        result.ended += 1
      } else if (action === 'retry') {
        const paid = stripe && record.stripeSubscriptionId ? await retryInvoice(stripe, record.stripeSubscriptionId) : false
        const next = afterRetry(state, settings)
        await updateRecord(engine, record.id, { ...dataOf(next), history: withHistory(record, [{ at: iso, text: paid ? 'Retried the card: paid.' : `Retried the card: not paid (attempt ${next.attempts}).` }]) })
        if (!paid) await sendSubscriptionEmail('retry', record, { graceEnds: state.graceEndsAt })
        result.retried += 1
      }
    } catch (error) {
      console.error('subscription dunning error:', error)
    }
  }
  return result
}
