'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const SetupWizardClient = dynamic(() => import('./SetupWizardClient').then((mod) => mod.SetupWizardClient), { ssr: false, loading: () => null })
