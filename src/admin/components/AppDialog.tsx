'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import './appDialog.css'

/**
 * In-app replacements for the browser's confirm(), alert() and prompt() (Task 62t, Modern Web Guidance:
 * native `<dialog>` with showModal). They do not block the page, take the portal's look and language, and
 * can offer more than two answers (appChoose). Every call returns a promise. When no AppDialogHost is mounted
 * (a screen outside the admin shell) they fall back to the browser's own pop-ups, so a call never fails.
 */

export type DialogTone = 'primary' | 'danger' | 'default'
export type DialogChoice = { value: string; label: string; tone?: DialogTone }

type Request =
  | { kind: 'confirm'; message: string; title?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean; resolve: (ok: boolean) => void }
  | { kind: 'alert'; message: string; title?: string; resolve: () => void }
  | { kind: 'prompt'; message: string; title?: string; defaultValue: string; confirmLabel?: string; resolve: (value: string | null) => void }
  | { kind: 'choose'; message: string; title?: string; choices: DialogChoice[]; resolve: (value: string | null) => void }

let enqueue: ((request: Request) => void) | null = null

/** Asks a yes or no question. Resolves true for the confirm button, false for Cancel or Escape. */
export function appConfirm(message: string, options: { title?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean } = {}): Promise<boolean> {
  if (!enqueue) return Promise.resolve(typeof window !== 'undefined' && window.confirm(message))
  const add = enqueue
  return new Promise((resolve) => add({ kind: 'confirm', message, ...options, resolve }))
}

/** Shows a message with one OK button. */
export function appAlert(message: string, options: { title?: string } = {}): Promise<void> {
  if (!enqueue) {
    if (typeof window !== 'undefined') window.alert(message)
    return Promise.resolve()
  }
  const add = enqueue
  return new Promise((resolve) => add({ kind: 'alert', message, ...options, resolve }))
}

/** Asks for one line of text. Resolves the text, or null for Cancel or Escape. */
export function appPrompt(message: string, defaultValue = '', options: { title?: string; confirmLabel?: string } = {}): Promise<string | null> {
  if (!enqueue) return Promise.resolve(typeof window !== 'undefined' ? window.prompt(message, defaultValue) : null)
  const add = enqueue
  return new Promise((resolve) => add({ kind: 'prompt', message, defaultValue, ...options, resolve }))
}

/** Offers several answers (for example Save and leave, Leave without saving, Stay). Resolves the chosen value, or null for Escape. */
export function appChoose(message: string, choices: DialogChoice[], options: { title?: string } = {}): Promise<string | null> {
  if (!enqueue) return Promise.resolve(typeof window !== 'undefined' && window.confirm(message) ? (choices[0]?.value ?? null) : null)
  const add = enqueue
  return new Promise((resolve) => add({ kind: 'choose', message, choices, ...options, resolve }))
}

/** Mount once in the admin shell. Shows queued requests one at a time in a modal `<dialog>`. */
export function AppDialogHost(): React.ReactElement {
  const t = useAdminT()
  const [queue, setQueue] = useState<Request[]>([])
  const current = queue[0]
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    enqueue = (request) => setQueue((list) => [...list, request])
    return () => {
      enqueue = null
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !current) return
    if (current.kind === 'prompt') setText(current.defaultValue)
    if (!dialog.open) dialog.showModal()
    if (current.kind === 'prompt') window.setTimeout(() => inputRef.current?.select(), 0)
  }, [current])

  const finish = (answer: 'ok' | 'cancel' | { choice: string }) => {
    if (!current) return
    if (current.kind === 'confirm') current.resolve(answer === 'ok')
    else if (current.kind === 'alert') current.resolve()
    else if (current.kind === 'prompt') current.resolve(answer === 'ok' ? text : null)
    else current.resolve(typeof answer === 'object' ? answer.choice : null)
    dialogRef.current?.close()
    setQueue((list) => list.slice(1))
  }

  const okLabel = current?.kind === 'confirm' || current?.kind === 'prompt' ? (current.confirmLabel ?? t('dialog.ok')) : t('dialog.ok')

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      aria-labelledby={current?.title ? titleId : undefined}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault()
        finish('cancel')
      }}
    >
      {current && (
        <form
          method="dialog"
          className="app-dialog__form"
          onSubmit={(event) => {
            event.preventDefault()
            if (current.kind !== 'choose') finish('ok')
          }}
        >
          {current.title && (
            <h2 id={titleId} className="app-dialog__title">
              {current.title}
            </h2>
          )}
          <p id={messageId} className="app-dialog__message">
            {current.message}
          </p>
          {current.kind === 'prompt' && (
            <input ref={inputRef} className="app-dialog__input" type="text" value={text} aria-labelledby={messageId} onChange={(event) => setText(event.target.value)} />
          )}
          <div className="app-dialog__actions">
            {current.kind === 'choose' ? (
              current.choices.map((choice) => (
                <button key={choice.value} type="button" className={`btn${choice.tone === 'primary' ? ' btn--primary' : choice.tone === 'danger' ? ' app-dialog__danger' : ''}`} onClick={() => finish({ choice: choice.value })}>
                  {choice.label}
                </button>
              ))
            ) : (
              <>
                {current.kind !== 'alert' && (
                  <button type="button" className="btn" onClick={() => finish('cancel')}>
                    {current.kind === 'confirm' && current.cancelLabel ? current.cancelLabel : t('common.cancel')}
                  </button>
                )}
                <button type="submit" className={`btn ${current.kind === 'confirm' && current.danger ? 'app-dialog__danger' : 'btn--primary'}`} autoFocus>
                  {okLabel}
                </button>
              </>
            )}
          </div>
        </form>
      )}
    </dialog>
  )
}

export default AppDialogHost
