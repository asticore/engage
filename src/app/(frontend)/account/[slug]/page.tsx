import React from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { BlockRenderer } from '@/components/blocks/BlockRenderer'
import { AccountShell } from '@/features/accounts/components/AccountShell'
import { accountMetadata } from '@/features/accounts'
import { requireCustomer } from '@/features/accounts/guards'
import { findPageByPath } from '@/utilities/pagePaths'
import { setBlockContext } from '@/lib/blockContext'

export const dynamic = 'force-dynamic'

/**
 * A site page shown inside the member portal: /account/<page slug> (the built-in screens such as /account/orders win over a page with the same slug). The portal frame (title bar, tabs, sign out) stays
 * around it, so pages such as Helpful documents or Newsletters look like the rest of the portal. Signed-in members only.
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const resolved = await findPageByPath([slug])
  return accountMetadata(resolved?.page.title ?? 'Member page')
}

export default async function AccountInfoRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const path = `/account/${slug}`
  await requireCustomer(path, { portalPage: true })
  const resolved = await findPageByPath([slug])
  if (!resolved) notFound()
  const page = resolved.page
  setBlockContext({ page: { title: page.title }, commentRef: { type: 'page', id: Number(page.id) }, path: `/${slug}` })
  const blocks = (page.blocks ?? []) as Array<{ id?: string }>
  return (
    <AccountShell title={page.title} current={path}>
      {blocks.map((block, index) => (
        <BlockRenderer key={block.id || index} block={block as never} index={index} />
      ))}
    </AccountShell>
  )
}
