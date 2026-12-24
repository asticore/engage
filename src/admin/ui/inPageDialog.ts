// In-page replacements for window.confirm and window.prompt.
// Native dialogs block browser automation and look out of place, so admin screens use these instead.

import type { FormEvent } from 'react'

type DialogOptions = {
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

function buildDialog(message: string, input: HTMLInputElement | null, opts: DialogOptions, done: (ok: boolean) => void) {
  const dialog = document.createElement('dialog')
  dialog.className = 'eg-inpage-dialog'
  dialog.setAttribute('role', 'alertdialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-label', message)
  dialog.style.cssText = 'max-width:32rem;width:calc(100% - 2rem);padding:1.25rem;border:1px solid var(--theme-elevation-150,#ccc);border-radius:8px;background:var(--theme-bg,#fff);color:var(--theme-text,#111)'
  const p = document.createElement('p')
  p.textContent = message
  p.style.cssText = 'margin:0 0 1rem;white-space:pre-wrap'
  dialog.appendChild(p)
  if (input) {
    input.style.cssText = 'width:100%;margin:0 0 1rem;box-sizing:border-box'
    input.setAttribute('aria-label', message)
    dialog.appendChild(input)
  }
  const row = document.createElement('div')
  row.style.cssText = 'display:flex;gap:.5rem;justify-content:flex-end'
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = 'btn btn--ghost'
  cancel.textContent = opts.cancelLabel ?? 'Cancel'
  const ok = document.createElement('button')
  ok.type = 'button'
  ok.className = opts.danger ? 'btn btn--primary btn-danger' : 'btn btn--primary'
  ok.setAttribute('data-eg-dialog-confirm', '')
  ok.textContent = opts.confirmLabel ?? 'OK'
  row.appendChild(cancel)
  row.appendChild(ok)
  dialog.appendChild(row)
  const close = (result: boolean) => {
    dialog.close()
    dialog.remove()
    done(result)
  }
  cancel.addEventListener('click', () => close(false))
  ok.addEventListener('click', () => close(true))
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(false) })
  input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); close(true) } })
  document.body.appendChild(dialog)
  dialog.showModal()
  ;(input ?? ok).focus()
}

/** Resolves true when the user confirms, false on cancel or Escape. */
export function confirmInPage(message: string, opts: Omit<DialogOptions, 'message'> = {}): Promise<boolean> {
  if (typeof document === 'undefined') return Promise.resolve(false)
  return new Promise((resolve) => buildDialog(message, null, { ...opts, message, danger: opts.danger ?? true, confirmLabel: opts.confirmLabel ?? 'Confirm' }, resolve))
}

/** Resolves the typed text, or null on cancel or Escape. */
export function promptInPage(message: string, defaultValue = '', opts: Omit<DialogOptions, 'message'> = {}): Promise<string | null> {
  if (typeof document === 'undefined') return Promise.resolve(null)
  const input = document.createElement('input')
  input.type = 'text'
  input.value = defaultValue
  return new Promise((resolve) => buildDialog(message, input, { ...opts, message }, (ok) => resolve(ok ? input.value : null)))
}

/**
 * For a form's onSubmit: stops the submit, asks in the page, and submits the form again when the person confirms.
 * The second submit (sent from here) passes straight through, so the form's own action runs once.
 */
export function confirmFormSubmit(event: FormEvent<HTMLFormElement>, message: string, opts: Omit<DialogOptions, 'message'> = {}): void {
  const form = event.currentTarget
  if (form.dataset.confirmed) return
  event.preventDefault()
  void confirmInPage(message, opts).then((ok) => {
    if (!ok) return
    form.dataset.confirmed = '1'
    form.requestSubmit()
    delete form.dataset.confirmed
  })
}
