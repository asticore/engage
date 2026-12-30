import { describe, expect, it } from 'vitest'

import { globalSettingsPath, screenSettingsPath } from '@/admin/settingsRedirect'

describe('old admin addresses', () => {
  it('a global form leads to its tab', () => {
    expect(globalSettingsPath('integrations')).toBe('/settings/system#integrations')
    expect(globalSettingsPath('site-details')).toBe('/settings/site#identity/site-details')
    expect(globalSettingsPath('header')).toBeNull()
  })
  it('a form replaced by a screen leads admins to the screen', () => {
    expect(globalSettingsPath('payment-settings', true)).toBe('/settings/content-commerce#shop/embed-shop-settings')
    expect(globalSettingsPath('payment-settings')).toBe('/settings/content-commerce#shop/payment-settings')
  })
  it('a screen leads to its card and keeps its query', () => {
    expect(screenSettingsPath('/cookie-consent')).toBe('/settings/design#cookie-banner/embed-cookie-consent')
    expect(screenSettingsPath('/translations', { q: 'a b' })).toBe('/settings/content-commerce?embed-translations=q%3Da%2Bb&tabs=translations#translations/embed-translations')
  })
  it('menu screens and other addresses stay', () => {
    expect(screenSettingsPath('/users/users')).toBeNull()
    expect(screenSettingsPath('/content/redirects')).toBeNull()
    expect(screenSettingsPath('/settings/system')).toBeNull()
    expect(screenSettingsPath('/security/two-factor')).toBeNull()
  })
})
