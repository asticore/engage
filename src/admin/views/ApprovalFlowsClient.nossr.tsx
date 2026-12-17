'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const ApprovalFlowsClient = dynamic(() => import('./ApprovalFlowsClient').then((mod) => mod.ApprovalFlowsClient), { ssr: false, loading: () => null })
