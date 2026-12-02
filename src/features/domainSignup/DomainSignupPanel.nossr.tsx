'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const DomainSignupPanel = dynamic(() => import('./DomainSignupPanel').then((mod) => mod.DomainSignupPanel), { ssr: false, loading: () => null })
