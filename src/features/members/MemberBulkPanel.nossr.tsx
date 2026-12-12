'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const MemberBulkPanel = dynamic(() => import('./MemberBulkPanel').then((mod) => mod.MemberBulkPanel), { ssr: false, loading: () => null })
