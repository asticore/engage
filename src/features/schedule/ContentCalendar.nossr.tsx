'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const ContentCalendar = dynamic(() => import('./ContentCalendar').then((mod) => mod.ContentCalendar), { ssr: false, loading: () => null })
