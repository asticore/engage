import { AreaHeader } from '@/admin/ui/AreaHeader'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { redirect } from 'next/navigation'

import { getAdminContext } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { QuotesAdminPanel } from '@/features/quotes/QuotesAdminPanel.nossr'
import { getFeatureFlags } from '@/utilities/features'

/** /admin/quotes: requests for quotes, offers and items, and the quotes sent back. Admin only. */
export async function QuotesView() {
  const context = await getAdminContext()
  const ui = await getAdminUi()
  if (!context.user) redirect(adminHref('/login', await getAdminRoot()))
  if (!context.isAdmin) return <p>{ui.t('quotes.admin.adminOnly')}</p>
  if (!(await getFeatureFlags()).quotes) return <p>{ui.t('quotes.admin.switchOn')}</p>
  return (
    <div className="settings-page">
      <AreaHeader slug="quotes">
        <h1 className="settings-page__title">{ui.t('quotes.admin.pageTitle')}</h1>
        <p className="settings-page__description">{ui.t('quotes.admin.pageDescription')}</p>
      </AreaHeader>
      <QuotesAdminPanel />
    </div>
  )
}

export default QuotesView
