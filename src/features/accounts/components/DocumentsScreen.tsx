import React from 'react'
import { notFound } from 'next/navigation'

import { requireCustomer } from '../guards'
import { portalSettings, type KeyDocument } from '../memberEvents'
import { AccountShell } from './AccountShell'

/** Documents grouped by their Group name, in the order the groups first appear. Ungrouped documents come last under "Other". */
const grouped = (documents: KeyDocument[]): { name: string; items: KeyDocument[] }[] => {
  const groups = new Map<string, KeyDocument[]>()
  for (const doc of documents) groups.set(doc.category, [...(groups.get(doc.category) ?? []), doc])
  const named = [...groups.entries()].filter(([name]) => name !== '').map(([name, items]) => ({ name, items }))
  const other = groups.get('')
  return other ? [...named, { name: named.length > 0 ? 'Other' : '', items: other }] : named
}

/** The Helpful documents page: files and links (legislation, presentations, the constitution) the site team lists under Members settings. Signed-in members only. */
export const DocumentsScreen: React.FC = async () => {
  await requireCustomer('/account/documents')
  const { documents } = await portalSettings()
  if (documents.length === 0) notFound()
  return (
    <AccountShell title="Helpful documents" current="/account/documents">
      {grouped(documents).map((group) => (
        <section key={group.name || 'all'}>
          {group.name ? <h2>{group.name}</h2> : null}
          {group.items.map((doc) => (
            <article className="account-card" key={doc.id}>
              <h3>
                <a href={doc.href} target="_blank" rel="noopener noreferrer">{doc.title}</a>
              </h3>
              {doc.description ? <p>{doc.description}</p> : null}
              {doc.fileName ? <p className="account-note">{doc.fileName}</p> : null}
            </article>
          ))}
        </section>
      ))}
    </AccountShell>
  )
}
