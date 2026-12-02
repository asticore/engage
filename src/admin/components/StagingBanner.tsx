import React from 'react'

import { STAGING_BLOCK_MESSAGE, isStaging } from '@/features/site/staging'
import { readHideSwitch } from '@/features/site/visibility'

const STRIP = { padding: '0.5rem 16px', background: '#ffe8cc', color: '#5a2d00', borderBottom: '1px solid #e08a00', fontSize: '0.9rem' } as const

/** A strip at the top of every admin page on a staging site, or on a live site hidden from search engines. */
export async function StagingBanner() {
  if (isStaging()) {
    return (
      <div role="status" style={STRIP}>
        <strong>Staging site.</strong> {STAGING_BLOCK_MESSAGE} Search engines are told to stay away.
      </div>
    )
  }
  if (!(await readHideSwitch())) return null
  return (
    <div role="status" style={STRIP}>
      <strong>Hidden from search engines.</strong> This live site is not indexed. Turn it off in Site Settings, General, when you are ready to launch.
    </div>
  )
}
