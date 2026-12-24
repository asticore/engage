'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const AdminAccentClient = dynamic(() => import('./AdminAccentClient').then((mod) => mod.AdminAccentClient), { ssr: false, loading: () => null })
