'use client'

import { useEffect } from 'react'
import { labelTables } from './labelTables'
import './responsive-tables.css'

/**
 * Turns every admin table with a header row into cards on phones (63ao). It only adds attributes
 * (`data-cards`, `data-label`, ARIA roles), so tables work unchanged without it. Opt a table out
 * with `data-no-cards`, for grids that are edited cell by cell.
 */
export function ResponsiveTables(): null {
  useEffect(() => {
    let frame = 0
    const run = () => {
      frame = 0
      labelTables(document.body)
    }
    const observer = new MutationObserver(() => {
      frame ||= requestAnimationFrame(run)
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    run()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])
  return null
}
