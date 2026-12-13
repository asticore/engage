import React from 'react'
import { notFound } from 'next/navigation'

import { requireCustomer } from '../guards'
import { portalSettings } from '../memberEvents'
import { AccountShell } from './AccountShell'

/** The Newsletters page: the old issues the site team lists under Members settings, in the order listed. Signed-in members only. */
export const NewslettersScreen: React.FC = async () => {
  await requireCustomer('/account/newsletters')
  const { newsletters } = await portalSettings()
  if (newsletters.length === 0) notFound()
  return (
    <AccountShell title="Newsletters" current="/account/newsletters">
      {newsletters.map((issue) => (
        <article className="account-card" key={issue.id}>
          {issue.issue ? <p className="account-note">{issue.issue}</p> : null}
          <h3>
            <a href={issue.href} target="_blank" rel="noopener noreferrer">{issue.title}</a>
          </h3>
          {issue.description ? <p>{issue.description}</p> : null}
          {issue.fileName ? <p className="account-note">{issue.fileName}</p> : null}
        </article>
      ))}
    </AccountShell>
  )
}
