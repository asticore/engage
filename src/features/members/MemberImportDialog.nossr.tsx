'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const MemberImportDialog = dynamic(() => import('./MemberImportDialog').then((mod) => mod.MemberImportDialog), { ssr: false, loading: () => null })
