/**
 * The events a webhook can subscribe to, and the fields each one may send. Pure data: no database,
 * no engine. Every event sends an allowlist of fields only, never a whole document, so a new column
 * on a collection can never leak into a webhook by accident.
 */

export const WEBHOOK_EVENTS = [
  'content.created',
  'content.updated',
  'content.published',
  'content.unpublished',
  'order.created',
  'order.paid',
  'order.refunded',
  'form.submitted',
  'booking.made',
  'booking.cancelled',
  'booking.rescheduled',
  'user.registered',
  'tracking-event.saved',
  'affiliate.joined',
  'affiliate.approved',
  'affiliate.commission.earned',
  'affiliate.payout.recorded',
  'audit.recorded',
  'stock.low',
  'course.enrolled',
  'subscription.started',
  'subscription.cancelled',
  'subscription.payment_failed',
  'task.assigned',
  'task.commented',
  'task.due',
  'comment.posted',
] as const

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]

/** Sent only by the Test button. Never offered as a subscription. */
export const TEST_EVENT = 'webhook.test' as const

/** Sent by an automation's "Call a webhook" step to the one webhook it names. Never offered as a subscription. */
export const AUTOMATION_STEP_EVENT = 'automation.step' as const

export const isWebhookEvent = (value: unknown): value is WebhookEvent => typeof value === 'string' && (WEBHOOK_EVENTS as readonly string[]).includes(value)

/** Admin label keys (uiStrings) for each event, in the order the editor lists them. */
export const EVENT_LABEL_KEYS: Record<WebhookEvent, string> = {
  'content.created': 'webhooks.event.content.created',
  'content.updated': 'webhooks.event.content.updated',
  'content.published': 'webhooks.event.content.published',
  'content.unpublished': 'webhooks.event.content.unpublished',
  'order.created': 'webhooks.event.order.created',
  'order.paid': 'webhooks.event.order.paid',
  'order.refunded': 'webhooks.event.order.refunded',
  'form.submitted': 'webhooks.event.form.submitted',
  'booking.made': 'webhooks.event.booking.made',
  'booking.cancelled': 'webhooks.event.booking.cancelled',
  'booking.rescheduled': 'webhooks.event.booking.rescheduled',
  'user.registered': 'webhooks.event.user.registered',
  'tracking-event.saved': 'webhooks.event.tracking-event.saved',
  'affiliate.joined': 'webhooks.event.affiliate.joined',
  'affiliate.approved': 'webhooks.event.affiliate.approved',
  'affiliate.commission.earned': 'webhooks.event.affiliate.commission.earned',
  'affiliate.payout.recorded': 'webhooks.event.affiliate.payout.recorded',
  'audit.recorded': 'webhooks.event.audit.recorded',
  'stock.low': 'webhooks.event.stock.low',
  'course.enrolled': 'webhooks.event.course.enrolled',
  'subscription.started': 'webhooks.event.subscription.started',
  'subscription.cancelled': 'webhooks.event.subscription.cancelled',
  'subscription.payment_failed': 'webhooks.event.subscription.payment_failed',
  'task.assigned': 'webhooks.event.task.assigned',
  'task.commented': 'webhooks.event.task.commented',
  'task.due': 'webhooks.event.task.due',
  'comment.posted': 'webhooks.event.comment.posted',
}

/** The fields each event may send. `values` on form.submitted is the entry's answers, as the form webhook sends them. */
export const EVENT_FIELDS: Record<WebhookEvent, readonly string[]> = {
  'content.created': ['id', 'collection', 'title', 'slug', 'status', 'createdAt', 'updatedAt'],
  'content.updated': ['id', 'collection', 'title', 'slug', 'status', 'createdAt', 'updatedAt'],
  'content.published': ['id', 'collection', 'title', 'slug', 'status', 'createdAt', 'updatedAt'],
  'content.unpublished': ['id', 'collection', 'title', 'slug', 'status', 'createdAt', 'updatedAt'],
  'order.created': ['id', 'status', 'amount', 'customerEmail', 'createdAt'],
  'order.paid': ['id', 'status', 'amount', 'customerEmail', 'createdAt'],
  'order.refunded': ['id', 'orderId', 'amount', 'reason', 'createdAt'],
  'form.submitted': ['id', 'formId', 'formTitle', 'submittedAt', 'values'],
  'booking.made': ['id', 'source', 'eventId', 'formId', 'guestCount', 'status', 'createdAt', 'number', 'typeId', 'typeTitle', 'startAt', 'endAt', 'customerName', 'customerEmail', 'amount'],
  'booking.cancelled': ['id', 'source', 'number', 'typeId', 'typeTitle', 'status', 'startAt', 'endAt', 'customerName', 'customerEmail', 'amount', 'createdAt'],
  'booking.rescheduled': ['id', 'source', 'number', 'typeId', 'typeTitle', 'status', 'startAt', 'endAt', 'customerName', 'customerEmail', 'amount', 'createdAt'],
  'user.registered': ['id', 'createdAt'],
  'tracking-event.saved': ['id', 'name', 'platformEvent', 'triggerType', 'enabled', 'createdAt', 'updatedAt'],
  'affiliate.joined': ['id', 'code', 'name', 'email', 'status', 'createdAt'],
  'affiliate.approved': ['id', 'code', 'name', 'email', 'status', 'createdAt'],
  'affiliate.commission.earned': ['id', 'affiliateId', 'orderId', 'amount', 'payableOn', 'createdAt'],
  'affiliate.payout.recorded': ['id', 'affiliateId', 'amount', 'note', 'createdAt'],
  'audit.recorded': ['action', 'actorEmail', 'collection', 'documentId', 'ip', 'detail', 'createdAt'],
  'stock.low': ['kind', 'productId', 'label', 'sku', 'qty', 'createdAt'],
  'course.enrolled': ['id', 'userId', 'courseId', 'source', 'status', 'enrolledAt'],
  'subscription.started': ['id', 'customerEmail', 'productName', 'status', 'startedAt'],
  'subscription.cancelled': ['id', 'customerEmail', 'productName', 'status', 'endedAt'],
  'subscription.payment_failed': ['id', 'customerEmail', 'productName', 'status', 'nextPaymentAt'],
  'task.assigned': ['id', 'boardId', 'title', 'assigneeId', 'dueDate', 'priority', 'createdAt'],
  'task.commented': ['id', 'boardId', 'title', 'assigneeId', 'dueDate', 'priority', 'createdAt'],
  'task.due': ['id', 'boardId', 'title', 'assigneeId', 'dueDate', 'priority', 'createdAt'],
  'comment.posted': ['id', 'refType', 'refId', 'title', 'parentId', 'name', 'content', 'createdAt'],
}

/** Keeps only the fields an event allows. Missing fields are left out; `undefined` never reaches the body. */
export function pickEventFields(event: WebhookEvent, source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of EVENT_FIELDS[event]) {
    if (source[key] !== undefined) out[key] = source[key]
  }
  return out
}
