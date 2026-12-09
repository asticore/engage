import React from 'react'
import type { Metadata } from 'next'

import { EventsScreen, accountMetadata } from '@/features/accounts'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return accountMetadata('Events')
}

export default async function AccountEventsRoute({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams
  return <EventsScreen month={month} />
}
