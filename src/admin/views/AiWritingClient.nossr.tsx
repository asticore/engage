'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const AiWritingClient = dynamic(() => import('./AiWritingClient').then((mod) => mod.AiWritingClient), { ssr: false, loading: () => null })
