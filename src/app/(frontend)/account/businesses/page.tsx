import React from 'react'
import type { Metadata } from 'next'

import { BusinessesScreen, accountMetadata } from '@/features/accounts'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return accountMetadata('Community businesses')
}

export default async function AccountBusinessesRoute() {
  return <BusinessesScreen />
}
