'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this screen.
export const ProductTemplatesPanel = dynamic(() => import('./ProductTemplatesPanel').then((mod) => mod.ProductTemplatesPanel), { ssr: false, loading: () => null })
