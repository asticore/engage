import React from 'react'
import { notFound } from 'next/navigation'

import { requireCustomer } from '../guards'
import { portalSettings, type CommunityBusiness } from '../memberEvents'
import { AccountShell } from './AccountShell'

const grouped = (businesses: CommunityBusiness[]): { name: string; items: CommunityBusiness[] }[] => {
  const groups = new Map<string, CommunityBusiness[]>()
  for (const business of businesses) groups.set(business.category, [...(groups.get(business.category) ?? []), business])
  const named = [...groups.entries()].filter(([name]) => name !== '').map(([name, items]) => ({ name, items }))
  const other = groups.get('')
  return other ? [...named, { name: named.length > 0 ? 'Other' : '', items: other }] : named
}

/** The Community businesses page: Jewish businesses the site team lists under Members settings, grouped by category. Signed-in members only. */
export const BusinessesScreen: React.FC = async () => {
  await requireCustomer('/account/businesses')
  const { businesses } = await portalSettings()
  if (businesses.length === 0) notFound()
  return (
    <AccountShell title="Community businesses" current="/account/businesses">
      {grouped(businesses).map((group) => (
        <section key={group.name || 'all'}>
          {group.name ? <h2>{group.name}</h2> : null}
          {group.items.map((business) => (
            <article className="account-card" key={business.id}>
              <h3>{business.website ? <a href={business.website} target="_blank" rel="noopener noreferrer">{business.name}</a> : business.name}</h3>
              {business.description ? <p>{business.description}</p> : null}
              {business.phone || business.email || business.address ? (
                <p className="account-note">
                  {[business.address, business.phone, business.email].filter(Boolean).join(' · ')}
                </p>
              ) : null}
            </article>
          ))}
        </section>
      ))}
    </AccountShell>
  )
}
