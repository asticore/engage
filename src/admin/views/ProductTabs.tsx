'use client'

import React, { useState } from 'react'

import { withViewTransition } from '@/admin/ui/viewTransition'
import { FieldRenderer } from '@/admin/fields/FieldRenderer'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { fieldLabel } from '@/admin/fields/shared'
import type { Field } from '@/engine'

/**
 * The product editor groups its option cards into tabs (General, Pricing, Inventory, Shipping, Packaging,
 * Advanced). Every tab stays mounted (hidden, not unmounted) so unsaved edits survive switching. Fields
 * outside a card (title, slug and so on) sit on General; a card this map does not name goes to Advanced.
 */
export type ProductTab = 'general' | 'pricing' | 'inventory' | 'shipping' | 'packaging' | 'advanced'

const TAB_ORDER: ProductTab[] = ['general', 'pricing', 'inventory', 'shipping', 'packaging', 'advanced']

const TAB_OF_CARD: Record<string, ProductTab> = {
  Attributes: 'general',
  Variations: 'general',
  'Bundle contents': 'general',
  'Kit choices': 'general',
  'External product': 'general',
  'Grouped product': 'general',
  Donation: 'general',
  Pricing: 'pricing',
  'Quantity limits and name your price': 'pricing',
  'Order bump': 'pricing',
  'Offers (bids)': 'pricing',
  Stock: 'inventory',
  Service: 'inventory',
  'Pre-order': 'inventory',
  'Shipping and tax': 'shipping',
  Downloads: 'shipping',
  'Packaging (cartons and pallets)': 'packaging',
}

/** Which tab each top-level field belongs to. Pure, so it can be tested. */
export function splitProductTabs(fields: Field[]): Record<ProductTab, Field[]> {
  const out: Record<ProductTab, Field[]> = { general: [], pricing: [], inventory: [], shipping: [], packaging: [], advanced: [] }
  for (const field of fields) {
    if (field.type !== 'collapsible') {
      out.general.push(field)
      continue
    }
    const label = fieldLabel(field)
    out[(typeof label === 'string' && TAB_OF_CARD[label]) || 'advanced'].push(field)
  }
  return out
}

export const ProductTabs: React.FC<{ fields: Field[]; readOnly?: boolean; isNew?: boolean }> = ({ fields, readOnly, isNew }) => {
  const t = useAdminT()
  const [active, setActive] = useState<ProductTab>('general')
  const buckets = splitProductTabs(fields)
  const labels: Record<ProductTab, string> = {
    general: t('product.tab.general'),
    pricing: t('product.tab.pricing'),
    inventory: t('product.tab.inventory'),
    shipping: t('product.tab.shipping'),
    packaging: t('product.tab.packaging'),
    advanced: t('product.tab.advanced'),
  }
  const shown = TAB_ORDER.filter((tab) => buckets[tab].length > 0)
  return (
    <div className="ec-product-tabs">
      {isNew ? (
        <div className="ec-product-tabs__checklist" role="note">
          <strong>{t('product.checklist.title')}</strong>
          <ol>
            <li>{t('product.checklist.general')}</li>
            <li>{t('product.checklist.pricing')}</li>
            <li>{t('product.checklist.inventory')}</li>
            <li>{t('product.checklist.save')}</li>
          </ol>
        </div>
      ) : null}
      <div className="ec-product-tabs__list" role="tablist">
        {shown.map((tab) => (
          <button
            aria-controls={`product-tab-${tab}`}
            aria-selected={active === tab}
            className={`ec-product-tabs__button${active === tab ? ' ec-product-tabs__button--active' : ''}`}
            id={`product-tab-button-${tab}`}
            key={tab}
            onClick={() => withViewTransition(() => setActive(tab))}
            role="tab"
            type="button"
          >
            {labels[tab]}
          </button>
        ))}
      </div>
      {shown.map((tab) => (
        <div aria-labelledby={`product-tab-button-${tab}`} hidden={active !== tab} id={`product-tab-${tab}`} key={tab} role="tabpanel">
          <FieldRenderer fields={buckets[tab]} readOnly={readOnly} />
        </div>
      ))}
    </div>
  )
}

export default ProductTabs
