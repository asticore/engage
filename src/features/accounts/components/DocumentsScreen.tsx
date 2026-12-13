import React from 'react'
import { notFound } from 'next/navigation'

import { requireCustomer } from '../guards'
import { portalSettings } from '../memberEvents'
import { AccountShell } from './AccountShell'

/** The Key documents page: files and links the site team lists under Members settings. Signed-in members only. */
export const DocumentsScreen: React.FC = async () => {
  await requireCustomer('/account/documents')
  const { documents } = await portalSettings()
  if (documents.length === 0) notFound()
  return (
    <AccountShell title="Key documents" current="/account/documents">
      {documents.map((doc) => (
        <article className="account-card" key={doc.id}>
          <h3>
            <a href={doc.href} target="_blank" rel="noopener noreferrer">{doc.title}</a>
          </h3>
          {doc.description ? <p>{doc.description}</p> : null}
          {doc.fileName ? <p className="account-note">{doc.fileName}</p> : null}
        </article>
      ))}
    </AccountShell>
  )
}
