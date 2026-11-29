'use client'
import React from 'react'

import type { AuthOptions } from '@/features/accounts/authOptions'
import { ForgotPasswordForm, RegisterForm, SignInForm } from '@/features/accounts/components/AuthForms'
import { SocialButtons } from '@/features/socialLogin/components/SocialButtons'

import { str } from './elementUtil'
import './wave71.css'

/** Wave 71 client elements (Task 10, 29b): login, registration and password reset forms. Defs: wave71Defs.ts. */

type P = Record<string, unknown>

/** Same rule as the sign-in screen: only paths inside the account area are followed after signing in. */
export function safeAccountNext(v: string): string {
  const t = v.trim()
  return t.startsWith('/account') && !t.startsWith('//') && !/[\s\\]/.test(t) ? t : '/account'
}

/** Other sign-in methods come from the small no-store endpoint, so a cached page still follows the settings. */
export function LoginFormElement(props: P): React.ReactElement {
  const next = safeAccountNext(str(props.redirect))
  const [opts, setOpts] = React.useState<AuthOptions | null>(null)
  React.useEffect(() => {
    let live = true
    fetch('/api/auth-options?place=account', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<AuthOptions>) : null))
      .then((v) => { if (live && v) setOpts(v) })
      .catch((): undefined => undefined)
    return (): void => { live = false }
  }, [])
  return (
    <div className="w71-form">
      <SignInForm next={next} passwordless={opts?.passwordless} phoneSignIn={opts?.smsCode} passkey={opts?.passkey} usernameSignIn={opts?.usernameSignIn} passwordOpen={opts?.passwordOpen ?? true} />
      {opts && <SocialButtons providers={opts.providers} next={next} area="account" />}
    </div>
  )
}

export function RegistrationFormElement(): React.ReactElement {
  return <div className="w71-form"><RegisterForm rules={{ minLength: 8, hint: '' }} /></div>
}

export function PasswordResetFormElement(): React.ReactElement {
  return <div className="w71-form"><ForgotPasswordForm /></div>
}

export const WAVE71_COMPONENTS: Record<string, React.ComponentType<Record<string, unknown>>> = {
  'login-form': LoginFormElement,
  'registration-form': RegistrationFormElement,
  'password-reset-form': PasswordResetFormElement,
}
