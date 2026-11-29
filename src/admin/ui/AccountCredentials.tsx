'use client'

/**
 * The signed-in person's own login details on their profile screen.
 *
 * - First login (the start email, or a password past its maximum age): a popup that stays up until the email and a new
 *   password are saved together, before the two-step and site setup steps. Same server rules as ever: the start password
 *   is refused and the email alone is refused.
 * - Always: two separate dropdowns, "Username and email" and "Change password", each saved on its own.
 */

import { useRouter } from 'next/navigation'
import React, { useRef, useState } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { useFocusTrap } from '@/admin/ui/useFocusTrap'

type Props = {
  userId: number | string
  email: string
  username: string
  /** The start login or an expired password: show the blocking popup. */
  loginChangeDue: boolean
  /** True for the start login, where the email field starts empty so the owner types their own. */
  startLogin: boolean
}

type Status = { kind: 'idle' | 'saving' | 'saved' | 'error'; text?: string }

async function patchUser(userId: number | string, body: Record<string, unknown>): Promise<string | null> {
  try {
    const response = await fetch(`/api/users/${userId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (response.ok) return null
    const json = (await response.json().catch(() => ({}))) as { errors?: { message?: string }[]; message?: string }
    return json.errors?.[0]?.message || json.message || `HTTP ${response.status}`
  } catch {
    return ''
  }
}

function Message({ status, fallback }: { status: Status; fallback: string }) {
  if (status.kind === 'idle' || status.kind === 'saving') return null
  return (
    <p role={status.kind === 'error' ? 'alert' : 'status'} className="doc-muted">
      {status.kind === 'error' ? status.text || fallback : status.text}
    </p>
  )
}

export function AccountCredentials({ userId, email: initialEmail, username: initialUsername, loginChangeDue, startLogin }: Props) {
  const t = useAdminT()
  const router = useRouter()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  useFocusTrap(dialogRef, loginChangeDue)

  const [email, setEmail] = useState(startLogin ? '' : initialEmail)
  const [username, setUsername] = useState(initialUsername)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [popup, setPopup] = useState<Status>({ kind: 'idle' })
  const [details, setDetails] = useState<Status>({ kind: 'idle' })
  const [passwordStatus, setPasswordStatus] = useState<Status>({ kind: 'idle' })

  const checkPassword = (): string | null => {
    if (!password) return t('account.needPassword')
    if (password !== confirm) return t('account.mismatch')
    return null
  }

  const saveLogin = async (event: React.FormEvent) => {
    event.preventDefault()
    const problem = checkPassword()
    if (problem) return setPopup({ kind: 'error', text: problem })
    setPopup({ kind: 'saving' })
    const error = await patchUser(userId, { email: email.trim(), password })
    if (error !== null) return setPopup({ kind: 'error', text: error })
    setPopup({ kind: 'saved', text: t('account.saved') })
    // The server guards send the owner on to two-step setup or the dashboard.
    router.refresh()
  }

  const saveDetails = async (event: React.FormEvent) => {
    event.preventDefault()
    setDetails({ kind: 'saving' })
    const error = await patchUser(userId, { email: email.trim(), username: username.trim() })
    if (error !== null) return setDetails({ kind: 'error', text: error })
    setDetails({ kind: 'saved', text: t('account.saved') })
    router.refresh()
  }

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    const problem = checkPassword()
    if (problem) return setPasswordStatus({ kind: 'error', text: problem })
    setPasswordStatus({ kind: 'saving' })
    const error = await patchUser(userId, { password })
    if (error !== null) return setPasswordStatus({ kind: 'error', text: error })
    setPassword('')
    setConfirm('')
    setPasswordStatus({ kind: 'saved', text: t('account.saved') })
    router.refresh()
  }

  const passwordFields = (prefix: string) => (
    <>
      <label htmlFor={`${prefix}-password`}>{t('account.newPassword')}</label>
      <input id={`${prefix}-password`} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} type="password" value={password} />
      <label htmlFor={`${prefix}-confirm`}>{t('account.confirmPassword')}</label>
      <input id={`${prefix}-confirm`} autoComplete="new-password" onChange={(e) => setConfirm(e.target.value)} type="password" value={confirm} />
    </>
  )

  return (
    <>
      {loginChangeDue ? (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div
            aria-labelledby="account-popup-title"
            aria-modal="true"
            className="card"
            data-testid="first-login-popup"
            ref={dialogRef}
            role="dialog"
            style={{ maxWidth: 440, width: '100%', maxHeight: '100%', overflow: 'auto' }}
            tabIndex={-1}
          >
            <form className="card-body stack" onSubmit={saveLogin}>
              <strong id="account-popup-title">{t('account.popupTitle')}</strong>
              <p className="doc-muted">{t('account.popupText')}</p>
              <label htmlFor="account-popup-email">{t('account.email')}</label>
              <input data-autofocus id="account-popup-email" autoComplete="email" onChange={(e) => setEmail(e.target.value)} required type="email" value={email} />
              {passwordFields('account-popup')}
              <Message status={popup} fallback={t('account.error')} />
              <button className="btn" disabled={popup.kind === 'saving'} type="submit">
                {popup.kind === 'saving' ? t('account.saving') : t('account.saveLogin')}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <details className="doc-group-card my-prefs__card" data-testid="account-details">
        <summary>{t('account.detailsTitle')}</summary>
        <form className="stack" onSubmit={saveDetails}>
          <label htmlFor="account-email">{t('account.email')}</label>
          <input id="account-email" autoComplete="email" onChange={(e) => setEmail(e.target.value)} required type="email" value={email} />
          <label htmlFor="account-username">{t('account.username')}</label>
          <input id="account-username" autoComplete="username" onChange={(e) => setUsername(e.target.value)} type="text" value={username} />
          <p className="doc-muted">{t('account.usernameHelp')}</p>
          <Message status={details} fallback={t('account.error')} />
          <button className="btn" disabled={details.kind === 'saving'} type="submit">
            {details.kind === 'saving' ? t('account.saving') : t('account.saveDetails')}
          </button>
        </form>
      </details>

      <details className="doc-group-card my-prefs__card" data-testid="account-password">
        <summary>{t('account.passwordTitle')}</summary>
        <form className="stack" onSubmit={savePassword}>
          {passwordFields('account')}
          <Message status={passwordStatus} fallback={t('account.error')} />
          <button className="btn" disabled={passwordStatus.kind === 'saving'} type="submit">
            {passwordStatus.kind === 'saving' ? t('account.saving') : t('account.savePassword')}
          </button>
        </form>
      </details>
    </>
  )
}
