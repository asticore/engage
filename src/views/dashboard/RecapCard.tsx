import React from 'react'

import type { AdminUiServer } from '@/admin/i18n/serverUi'
import type { Recap } from '@/features/rewards/recap'

/** Monday's look back at last week. Server only. */
export const RecapCard: React.FC<{ recap: Recap; t: AdminUiServer['t'] }> = ({ recap, t }) => (
  <section aria-labelledby="eg-home-recap">
    <h2 className="eg-home__heading" id="eg-home-recap">
      {t('home.recap')}
    </h2>
    <p className="eg-home__recap">{t('home.recapLine', { points: recap.points, badges: recap.badges })}</p>
  </section>
)
