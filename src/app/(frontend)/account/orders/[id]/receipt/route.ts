import { NextResponse } from 'next/server'

import { accountContext } from '@/features/accounts/session'
import { orderForCustomer } from '@/features/accounts/orders'
import { donationReceiptOrder } from '@/features/ecommerce/lib/donations'
import { renderInvoiceHtml, type InvoiceOrder } from '@/features/ecommerce/lib/invoice'
import { htmlResponse, loadInvoiceData, parseOrderId } from '@/features/ecommerce/server/adminOrder'

export const dynamic = 'force-dynamic'

/**
 * GET /account/orders/:id/receipt: a printable donation (tax) receipt for the signed-in customer's own order.
 * Ownership is the same access-enforced read the order screen uses; the order is never chosen by anything but
 * the session. Only donation lines are listed. 404 when the order is not theirs or has no donation.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const context = await accountContext()
  if (!context.flags.accounts) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!context.user) return NextResponse.json({ error: 'Sign in to see your receipt.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  const id = parseOrderId((await params).id)
  if (id === null) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const owned = await orderForCustomer(context.engine as never, context.user as never, String(id))
  if (!owned) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const data = await loadInvoiceData(context.engine as never, id)
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const receipt = donationReceiptOrder(data.order as InvoiceOrder & Record<string, unknown>)
  if (!receipt) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const footer = [receipt.receiptText, data.settings.footerText ?? ''].filter(Boolean).join('\n\n')
  return htmlResponse(
    renderInvoiceHtml(receipt.order, data.store, { ...data.settings, titleMode: 'receipt', showShipping: false, showCustomerNote: false, notes: '', terms: '', footerText: footer }),
  )
}
