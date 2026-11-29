import type { D1Like } from '@/features/apiKeys'
import { buildExportDocument, type ExportInput } from './core'
import { canSeeBookingsByEmail } from '@/features/accounts/access'
import { asEngine, commerceRecords, customerRecords } from './data'

/** Comments written under the account or the email. The table exists only once Comments has been switched on. */
async function commentRecords(d1: D1Like, userId: number, email: string): Promise<Record<string, unknown>[]> {
  try {
    const res = await d1
      .prepare("SELECT id, ref_id, parent_id, content, status, created_at FROM eg_comments WHERE user_id = ?1 OR (?2 != '' AND author_email = ?2) ORDER BY id ASC LIMIT 1000")
      .bind(userId, email.toLowerCase())
      .all<Record<string, unknown>>()
    return res.results.map((r) => ({ id: r.id, postId: r.ref_id, parentId: r.parent_id ?? null, content: r.content, status: r.status, createdAt: r.created_at }))
  } catch {
    return []
  }
}

/** The customer's data document for the signed-in customer. The caller passes the session user only. */
export async function exportCustomerData(
  engine: unknown,
  d1: D1Like,
  user: { id: number; email: string } & Record<string, unknown>,
  now: Date = new Date(),
): Promise<Record<string, unknown>> {
  const email = String(user.email ?? '')
  const records = await customerRecords(asEngine(engine), d1, Number(user.id), email)
  const commerce = await commerceRecords(asEngine(engine), Number(user.id), email)
  const input: ExportInput = {
    user,
    addresses: records.addresses,
    orders: records.orders,
    // Guest bookings are matched by address, so they are exported only once the address is verified.
    bookings: canSeeBookingsByEmail(user) ? records.bookings : [],
    submissions: records.submissions.map((s) => ({ form: s.form, submittedAt: s.submittedAt, values: s.values })),
    storeCredit: commerce.storeCredit,
    creditMovements: commerce.movements,
    carts: commerce.carts,
    reviews: commerce.reviews,
    comments: await commentRecords(d1, Number(user.id), email),
    requestedAt: now.toISOString(),
  }
  return buildExportDocument(input)
}
