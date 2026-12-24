'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

/** A task's details in a modal `<dialog>`. Escape, Close or a click outside shuts it. */
export function TaskDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} className="eg-gs-dialog" aria-labelledby={titleId} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close() }}>
      <div className="eg-gs-dialogBody">
        <h3 id={titleId} className="eg-gs-dialogTitle">{title}</h3>
        {children}
        <div className="eg-gs-dialogFoot">
          <button type="button" className="btn" onClick={() => ref.current?.close()}>Close</button>
        </div>
      </div>
    </dialog>
  )
}
