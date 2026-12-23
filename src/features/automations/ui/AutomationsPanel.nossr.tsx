'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const AutomationsPanel = dynamic(() => import('./AutomationsPanel').then((mod) => mod.AutomationsPanel), { ssr: false, loading: () => null })
