import { AreaHeader } from '@/admin/ui/AreaHeader'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'

import { getAdminContext } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { ContentCalendar } from '@/features/schedule/ContentCalendar.nossr'
import { CALENDAR_COLLECTIONS } from '@/features/schedule/calendarCore'

/** /admin/content-calendar: pages, posts, events, courses and products published or scheduled, on one calendar. */
export async function ContentCalendarView() {
  const context = await getAdminContext()
  if (!context.user) redirect(adminHref('/login', await getAdminRoot()))
  const ui = await getAdminUi()
  const readable = CALENDAR_COLLECTIONS.filter((slug) => context.isAdmin || context.permissions.collections?.[slug]?.read)
  return (
    <div className="list-view">
      <AreaHeader slug="content-calendar">
        <h1>{ui.t('cal.allContent')}</h1>
      </AreaHeader>
      {readable.length === 0 ? <p>{ui.t('cal.noAccess')}</p> : <ContentCalendar collections={[...readable]} showTypeFilter />}
    </div>
  )
}
