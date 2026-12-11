import React from 'react'
import type { Metadata } from 'next'

import { DocumentsScreen, accountMetadata } from '@/features/accounts'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return accountMetadata('Key documents')
}

export default async function AccountDocumentsRoute() {
  return <DocumentsScreen />
}
