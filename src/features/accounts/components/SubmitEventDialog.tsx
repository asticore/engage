'use client'

import React, { useRef } from 'react'

/** A button that opens the submit-an-event form in a popup, so the page stays about the calendar. */
export function SubmitEventDialog({ children, label = 'Submit an event' }: { children: React.ReactNode; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="btn btn--primary" onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog
        ref={ref}
        className="member-dialog"
        aria-label={label}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close()
        }}
      >
        <div className="member-dialog__head">
          <h2>{label}</h2>
          <button type="button" className="member-dialog__close" aria-label="Close" onClick={() => ref.current?.close()}>
            ×
          </button>
        </div>
        {children}
      </dialog>
    </>
  )
}
