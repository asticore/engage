import { redirect } from 'next/navigation'

import { getAdminContext } from '@/admin/auth'
import { ProductTemplatesPanel } from '@/features/productTemplates/components/ProductTemplatesPanel.nossr'
import { adminHref } from '@/features/security/adminPath'
import { getAdminRoot } from '@/features/security/settings'
import { getAdminUi } from '@/admin/i18n/serverUi'

/** /admin/product-templates: a page layout and CSS for one product, category or tag. Administrators only. */
export async function ProductTemplatesView() {
  const context = await getAdminContext()
  if (!context.user) redirect(adminHref('/login', await getAdminRoot()))
  const { t } = await getAdminUi()
  if (!context.isAdmin) return <p>{t('productTemplate.intro')}</p>
  return (
    <div className="settings-page">
      <div className="settings-page__header">
        <h1 className="settings-page__title">{t('productTemplate.title')}</h1>
        <p className="settings-page__description">{t('productTemplate.intro')}</p>
      </div>
      <ProductTemplatesPanel />
    </div>
  )
}

export default ProductTemplatesView
