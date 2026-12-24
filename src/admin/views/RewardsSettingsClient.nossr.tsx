'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const RewardsSettingsClient = dynamic(() => import('./RewardsSettingsClient').then((mod) => mod.RewardsSettingsClient), { ssr: false, loading: () => null })
