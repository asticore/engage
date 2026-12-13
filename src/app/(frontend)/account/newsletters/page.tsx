import React from 'react'
import type { Metadata } from 'next'

import { NewslettersScreen, accountMetadata } from '@/features/accounts'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return accountMetadata('Newsletters')
}

export default async function AccountNewslettersRoute() {
  return <NewslettersScreen />
}
