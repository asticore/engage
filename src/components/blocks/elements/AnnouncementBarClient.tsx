'use client'

import React, { useEffect, useState } from 'react'

/** The strip itself. A closed bar stays closed for the rest of the visit (sessionStorage, keyed by its text). */
export const AnnouncementBarClient: React.FC<{ text: string; href: string; dismissible: boolean; background: string; textColor: string }> = ({ text, href, dismissible, background, textColor }) => {
  const [closed, setClosed] = useState(false)
  const storeKey = `eg-announce-${text.slice(0, 40)}`
  useEffect(() => {
    try {
      if (dismissible && window.sessionStorage.getItem(storeKey) === '1') setClosed(true)
    } catch {
      /* storage blocked: the bar just shows */
    }
  }, [dismissible, storeKey])
  if (closed) return null
  return (
    <div className="be-el-announce" role="region" aria-label="Announcement" style={{ background, color: textColor }}>
      <span className="be-el-announce__text">
        {href ? (
          <a href={href} style={{ color: 'inherit', textDecoration: 'underline' }}>
            {text}
          </a>
        ) : (
          text
        )}
      </span>
      {dismissible ? (
        <button
          type="button"
          className="be-el-announce__close"
          aria-label="Close announcement"
          style={{ color: textColor }}
          onClick={() => {
            setClosed(true)
            try {
              window.sessionStorage.setItem(storeKey, '1')
            } catch {
              /* ignore */
            }
          }}
        >
          &times;
        </button>
      ) : null}
    </div>
  )
}
