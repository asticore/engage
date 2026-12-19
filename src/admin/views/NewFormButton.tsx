'use client'

import React, { useState } from 'react'
import { createBlankForm } from '@/views/visualEditor/formRelation'
import { appAlert } from '@/admin/components/AppDialog'

/** Forms list (`editorBase` is the admin address of the form editor, ending in a slash): makes a blank draft form and opens it in the visual editor, where forms are designed (Task 62zc). */
export function NewFormButton({ label, title, editorBase }: { label: string; title: string; editorBase: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="btn btn--primary"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        const result = await createBlankForm(title)
        if ('error' in result) {
          setBusy(false)
          await appAlert(result.error)
          return
        }
        window.location.assign(`${editorBase}${encodeURIComponent(String(result.id))}`)
      }}
    >
      {label}
    </button>
  )
}

export default NewFormButton
