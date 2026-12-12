import type { Engine } from '@/engine'

import { passwordOpenFor, type SignInPlace } from './placeMethods'
import { passkeySignInAvailable } from './passkeysWiring'
import { passwordlessOptions } from './passwordlessWiring'
import { phoneSignInAvailable } from './phoneSignInWiring'
import { getSecuritySettings, DEFAULT_SECURITY_SETTINGS } from '@/features/security/settings'
import { publicProviders } from '@/features/socialLogin/public'
import { accountAccessOptions } from './accessOptions'
import type { PublicProvider } from '@/features/socialLogin/settings'

/** Which sign-in methods are on for one public place. Booleans and button labels only, no secrets. */
export type AuthOptions = {
  place: SignInPlace
  passwordOpen: boolean
  usernameSignIn: boolean
  passwordless: { magicLink: boolean; emailCode: boolean }
  passkey: boolean
  /** A texted sign-in code is on for this place. */
  smsCode: boolean
  providers: PublicProvider[]
  /** Members setting "Allow registration": the Create account links and screen are on. */
  register: boolean
  /** Members setting "Allow password reset": the Forgot password links and screen are on. */
  passwordReset: boolean
}

/** Same values the sign-in screen reads on the server; the Login form element fetches them in the browser. */
export const readAuthOptions = async (engine: Engine, place: SignInPlace): Promise<AuthOptions> => ({
  place,
  passwordOpen: await passwordOpenFor(engine, place).catch((): boolean => true),
  usernameSignIn: await getSecuritySettings(engine as never).then((v) => v.usernameSignIn.enabled, (): boolean => DEFAULT_SECURITY_SETTINGS.usernameSignIn.enabled),
  passwordless: await passwordlessOptions(engine, place).catch(() => ({ magicLink: false, emailCode: false })),
  passkey: await passkeySignInAvailable(engine, place).catch((): boolean => false),
  smsCode: await phoneSignInAvailable(place),
  providers: await publicProviders(engine, place),
  ...(await accountAccessOptions()),
})
