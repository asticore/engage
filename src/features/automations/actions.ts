/** The push and webhook steps, on top of what Notifications and Webhooks already do. Loaded only when a run needs one. */

import { pushToAll } from '@/features/push/send'
import { loadVapidKeys, removeSubscription, type StoredSubscription } from '@/features/push/store'
import { attemptDelivery, queueFor } from '@/features/webhooks/delivery'
import { AUTOMATION_STEP_EVENT } from '@/features/webhooks/events'

import type { D1 } from './store'

type Sent = { ok: boolean; error?: string }

export async function sendPushTo(d1: D1, userId: number, message: { title: string; body: string; url?: string }): Promise<Sent> {
  const db = d1 as unknown as Parameters<typeof loadVapidKeys>[0]
  const subs = (await db.prepare('SELECT id, endpoint, p256dh, auth FROM eg_push_subscriptions WHERE user_id = ?1').bind(userId).all<StoredSubscription>().catch(() => ({ results: [] as StoredSubscription[] }))).results
  if (subs.length === 0) return { ok: false, error: 'That person has not switched on notifications in any browser.' }
  const subject = `mailto:noreply@${process.env.SITE_URL ? new URL(process.env.SITE_URL).hostname : 'example.com'}`
  const result = await pushToAll(subs, message, await loadVapidKeys(db, new Date().toISOString()), subject)
  for (const endpoint of result.removed) await removeSubscription(db, endpoint)
  return result.failed > 0 && result.sent === 0 ? { ok: false, error: 'The notification could not be delivered.' } : { ok: true }
}

/** Sends to the one webhook the step names. A delivery that fails is retried by the webhook timer. */
export async function callWebhook(webhookId: number, data: Record<string, unknown>): Promise<Sent> {
  const [{ webhookStores }, { notifyWebhookAdmins }] = await Promise.all([import('@/features/webhooks/runtime'), import('@/features/webhooks/emit')])
  const deps = { store: webhookStores().store, notifyAdmins: notifyWebhookAdmins }
  const hook = await deps.store.findById(webhookId)
  if (!hook || !hook.enabled) return { ok: false, error: 'The webhook is off or was deleted.' }
  const outcome = await attemptDelivery(deps, await queueFor(deps, hook, AUTOMATION_STEP_EVENT, data))
  return outcome.status === 'failed' || outcome.status === 'skipped' ? { ok: false, error: outcome.error ?? 'The webhook did not accept it.' } : { ok: true }
}
