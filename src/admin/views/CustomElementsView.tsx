import { redirect } from 'next/navigation'

import { getAdminContext } from '@/admin/auth'
import { CustomElementsPanel } from '@/features/customElements/components/CustomElementsPanel.nossr'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { getAdminUi } from '@/admin/i18n/serverUi'

/** /admin/custom-elements: build elements from HTML, CSS and JavaScript. Administrators only. */
export async function CustomElementsView() {
  const context = await getAdminContext()
  if (!context.user) redirect(adminHref('/login', await getAdminRoot()))
  const { t } = await getAdminUi()
  if (!context.isAdmin) return <p>{t('customElement.intro')}</p>
  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">{t('customElement.title')}</h1>
        <p className="settings-page__description">{t('customElement.intro')}</p>
      </div>
      <CustomElementsPanel />
    </div>
  )
}

export default CustomElementsView
