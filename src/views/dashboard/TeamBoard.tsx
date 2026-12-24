import React from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import type { AdminUiServer } from '@/admin/i18n/serverUi'
import type { BoardRow } from '@/features/rewards/teamBoard'

/** The My preferences screen, where a person switches points off for themselves. Written out: importing it from the client file would give a client reference. */
const MY_PREFERENCES_PATH = '/settings/my-preferences'

/** This week's team board on Home. Server only: the rows come from `loadTeamBoard`, already ranked and filtered. */
export const TeamBoard: React.FC<{ rows: BoardRow[]; me: number; t: AdminUiServer['t'] }> = ({ rows, me, t }) => (
  <section aria-labelledby="eg-home-team">
    <h2 className="eg-home__heading" id="eg-home-team">
      {t('home.team')}
    </h2>
    <p className="eg-home__team-help">{t('home.teamHelp')}</p>
    {rows.length === 0 ? (
      <p className="eg-home__empty">{t('home.teamEmpty')}</p>
    ) : (
      <div className="eg-home__table-wrap">
        <table className="eg-home__table eg-home__team">
          <thead>
            <tr>
              <th scope="col">{t('home.teamPlace')}</th>
              <th scope="col">{t('home.teamPerson')}</th>
              <th scope="col">{t('home.teamPublished')}</th>
              <th scope="col">{t('home.teamImproved')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const own = row.id === me
              return (
                <tr className={own ? 'eg-home__team-me' : undefined} key={row.id}>
                  <td>
                    <span className={row.place === 1 ? 'eg-home__place eg-home__place--first' : 'eg-home__place'}>{row.place}</span>
                  </td>
                  <th scope="row">{own ? t('home.teamYou', { name: row.name }) : row.name}</th>
                  <td>{row.published}</td>
                  <td>{row.improved}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )}
    <p className="eg-home__team-help">
      <AdminLink path={MY_PREFERENCES_PATH}>{t('home.teamLeave')}</AdminLink>
    </p>
  </section>
)
