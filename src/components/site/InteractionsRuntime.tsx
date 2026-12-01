'use client'

import { useEffect } from 'react'

import { startInteractions } from './interactions.client'

/** Starts the Interactions runtime. Rendered (lazily) only by blocks that have interactions, so other pages never load it. */
export default function InteractionsRuntime(): null {
  useEffect(() => {
    // Skipped in the visual editor canvas, like Spark: editing never runs actions.
    if (document.querySelector('[data-spark-skip]')) return
    return startInteractions()
  }, [])
  return null
}
