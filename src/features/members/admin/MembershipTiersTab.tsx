import Link from 'next/link'

import { adminCollectionPath } from '@/admin/adminPaths'
import { MEMBERSHIP_TIERS_SLUG } from '../slugs'
import { EmptyState } from '@/admin/ui/EmptyState'

type TierRow = { id: number | string; name?: unknown; rank?: unknown; price?: unknown; interval?: unknown; active?: unknown }

const INTERVALS: Record<string, string> = { 'one-time': 'One-off payment', monthly: 'Monthly', quarterly: 'Every 3 months', yearly: 'Yearly' }

/** The Membership tiers tab on the Users page: every tier with its rank, price and state, linked to its edit page. */
export function MembershipTiersTab({ tiers, canCreate }: { tiers: TierRow[]; canCreate: boolean }) {
  const base = adminCollectionPath(MEMBERSHIP_TIERS_SLUG)
  return (
    <div className="stack">
      {canCreate ? (
        <p>
          <Link className="btn btn--primary" href={`${base}/create`}>
            Add a tier
          </Link>
        </p>
      ) : null}
      {tiers.length === 0 ? (
        <EmptyState
          art="people"
          title="No membership tiers yet."
          action={canCreate ? <Link className="btn btn--primary" href={`${base}/create`}>Add a tier</Link> : undefined}
        />
      ) : (
        <div className="list-table-wrapper">
          <table className="list-table">
            <thead>
              <tr>
                <th className="list-th" scope="col">Name</th>
                <th className="list-th" scope="col">Rank</th>
                <th className="list-th" scope="col">Price</th>
                <th className="list-th" scope="col">Charged</th>
                <th className="list-th" scope="col">On sale</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((tier) => (
                <tr className="list-row" key={tier.id}>
                  <td className="list-td">
                    <Link href={`${base}/${tier.id}`}>{String(tier.name ?? `Tier #${tier.id}`)}</Link>
                  </td>
                  <td className="list-td">{String(tier.rank ?? '')}</td>
                  <td className="list-td">{Number(tier.price ?? 0) === 0 ? 'Free' : String(tier.price)}</td>
                  <td className="list-td">{INTERVALS[String(tier.interval ?? '')] ?? String(tier.interval ?? '')}</td>
                  <td className="list-td">{tier.active === false ? 'No' : 'Yes'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
