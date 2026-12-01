'use client'

import dynamic from 'next/dynamic'

/** Client boundary so the runtime is its own chunk. StyledBlock renders it only when a block has interactions. */
const InteractionsRuntimeLazy = dynamic(() => import('./InteractionsRuntime'), { ssr: false })

export default InteractionsRuntimeLazy
