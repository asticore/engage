'use client'

import dynamic from 'next/dynamic'

// Loaded in the browser only, so the Worker does not carry a server-render copy of this card.
export const GoogleMonthCharts = dynamic(() => import('./GoogleMonthCharts').then((mod) => mod.GoogleMonthCharts), { ssr: false, loading: () => null })
