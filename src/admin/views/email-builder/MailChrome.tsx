'use client'

import React from 'react'
import type { Client } from '@/features/emailAutomations/clients'

type Props = { client: Client; subject: string; preheader: string; dark: boolean; senderName: string; children: React.ReactNode }

const Avatar = ({ name }: { name: string }) => <span className="mc-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>

/**
 * The mail app around the email: how the message looks once it is open in that app, with its own toolbar and
 * header. A drawing, not the real app, so the email sits where it would in a real inbox.
 */
export function MailChrome({ client, subject, preheader, dark, senderName, children }: Props) {
  const addr = 'no-reply@yoursite.com'
  const cls = `mc mc--${client.id}${dark ? ' mc--dark' : ''}`
  switch (client.id) {
    case 'gmail':
      return (
        <div className={cls} style={{ width: client.width }}>
          <div className="mc-bar"><span className="mc-logo">Gmail</span><span className="mc-search">Search mail</span></div>
          <div className="mc-tools"><span>&#8592;</span><span>Archive</span><span>Delete</span><span>Mark unread</span></div>
          <div className="mc-head">
            <h4 className="mc-subject">{subject || '(no subject)'} <span className="mc-chip">Inbox</span></h4>
            <div className="mc-from"><Avatar name={senderName} /><div><strong>{senderName}</strong> <span className="mc-dim">&lt;{addr}&gt;</span><div className="mc-dim">to me</div></div><span className="mc-dim mc-date">10:42 AM (2 minutes ago)</span></div>
          </div>
          <div className="mc-body">{children}</div>
        </div>
      )
    case 'outlook-windows':
      return (
        <div className={cls} style={{ width: client.width }}>
          <div className="mc-bar"><span className="mc-logo">Outlook</span><span className="mc-menu">File&nbsp;&nbsp;Home&nbsp;&nbsp;Send / Receive&nbsp;&nbsp;View</span></div>
          <div className="mc-tools"><span>Delete</span><span>Archive</span><span>Reply</span><span>Reply All</span><span>Forward</span></div>
          <div className="mc-head">
            <div className="mc-from"><Avatar name={senderName} /><div><strong>{senderName}</strong><div className="mc-dim">{addr}</div></div><span className="mc-dim mc-date">Thu 17/12/2026 10:42</span></div>
            <h4 className="mc-subject">{subject || '(no subject)'}</h4>
          </div>
          <div className="mc-body">{children}</div>
        </div>
      )
    case 'outlook-web':
      return (
        <div className={cls} style={{ width: client.width }}>
          <div className="mc-bar"><span className="mc-logo">Outlook</span><span className="mc-search">Search</span></div>
          <div className="mc-tools"><span>Reply</span><span>Reply all</span><span>Forward</span><span>Delete</span></div>
          <div className="mc-head">
            <h4 className="mc-subject">{subject || '(no subject)'}</h4>
            <div className="mc-from"><Avatar name={senderName} /><div><strong>{senderName}</strong> <span className="mc-dim">&lt;{addr}&gt;</span></div><span className="mc-dim mc-date">Thu 10:42</span></div>
          </div>
          <div className="mc-body">{children}</div>
        </div>
      )
    case 'apple-mail':
      return (
        <div className={cls} style={{ width: client.width }}>
          <div className="mc-bar"><span className="mc-dots"><i /><i /><i /></span><span className="mc-menu">Inbox</span></div>
          <div className="mc-head">
            <div className="mc-from"><Avatar name={senderName} /><div><strong>{senderName}</strong><div className="mc-dim">{subject || '(no subject)'}</div><div className="mc-dim">To: Me</div></div><span className="mc-dim mc-date">10:42 AM</span></div>
          </div>
          <div className="mc-body">{children}</div>
        </div>
      )
    case 'yahoo':
      return (
        <div className={cls} style={{ width: client.width }}>
          <div className="mc-bar"><span className="mc-logo">yahoo!mail</span><span className="mc-search">Search</span></div>
          <div className="mc-tools"><span>Reply</span><span>Forward</span><span>Archive</span><span>Delete</span></div>
          <div className="mc-head">
            <h4 className="mc-subject">{subject || '(no subject)'}</h4>
            <div className="mc-from"><Avatar name={senderName} /><div><strong>{senderName}</strong> <span className="mc-dim">&lt;{addr}&gt;</span></div><span className="mc-dim mc-date">Thu, 17 Dec, 10:42</span></div>
          </div>
          <div className="mc-body">{children}</div>
        </div>
      )
    case 'ios-mail':
    case 'android-gmail': {
      const ios = client.id === 'ios-mail'
      return (
        <div className={`${cls} mc--phone`} style={{ width: client.width }}>
          <div className="mc-status"><span>{ios ? '9:41' : '10:42'}</span><span>{ios ? '5G' : '4G'} &#9646;&#9646;&#9646;</span></div>
          <div className="mc-nav">{ios ? <span>&#8249; Inbox</span> : <span>&#8592;</span>}<span className="mc-dim">{ios ? '\u25B2 \u25BC' : 'Archive \u00B7 Delete'}</span></div>
          <div className="mc-head">
            <div className="mc-from"><Avatar name={senderName} /><div><strong>{senderName}</strong><div className="mc-dim">{ios ? 'To: Me' : 'to me'}</div></div><span className="mc-dim mc-date">10:42</span></div>
            <h4 className="mc-subject">{subject || '(no subject)'}</h4>
            {preheader && <div className="mc-dim mc-pre">{preheader}</div>}
          </div>
          <div className="mc-body">{children}</div>
        </div>
      )
    }
    default:
      return <div className={cls} style={{ width: client.width }}>{children}</div>
  }
}
