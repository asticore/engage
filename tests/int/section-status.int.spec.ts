import { describe, expect, it } from 'vitest'
import { globalStatus, linkStatus, trackingOnCount } from '@/admin/settings/sectionStatus'

describe('settings section status chips', () => {
  it('backups follow the schedule switch', () => {
    expect(globalStatus('backup-settings', { schedule: { enabled: true } })).toEqual({ label: 'On', tone: 'on' })
    expect(globalStatus('backup-settings', {})?.label).toBe('Off')
  })

  it('payments are on when any method is on', () => {
    expect(globalStatus('payment-settings', { stripe: { enabled: true } })?.tone).toBe('on')
    expect(globalStatus('payment-settings', { offline: { codEnabled: true } })?.tone).toBe('on')
    expect(globalStatus('payment-settings', { stripe: { enabled: false } })?.tone).toBe('off')
  })

  it('languages follow the multilingual switch and speed follows page caching', () => {
    expect(globalStatus('language-settings', { multilingual: { enabled: true } })?.label).toBe('On')
    expect(globalStatus('language-settings', {})?.tone).toBe('off')
    expect(globalStatus('speed-settings', { caching: { pageCache: true } })?.tone).toBe('on')
    expect(globalStatus('speed-settings', { caching: { pageCache: false } })?.label).toBe('Off')
  })

  it('counts the tracking switches that are on', () => {
    expect(trackingOnCount({ google: { ga4Enabled: true, gtmEnabled: true }, metaPixel: { enabled: true } })).toBe(3)
    expect(globalStatus('integrations', { google: { ga4Enabled: true } })?.label).toBe('1 tracking on')
    expect(globalStatus('integrations', null)?.label).toBe('Tracking off')
  })

  it('cookie consent link reads the consent switch and is empty without the global', () => {
    expect(linkStatus('Cookie consent', { integrations: { consent: { enabled: true } } })?.label).toBe('On')
    expect(linkStatus('Cookie consent', {})).toBeNull()
  })

  it('gives no chip to a global with no on/off state', () => {
    expect(globalStatus('seo-settings', {})).toBeNull()
  })
})
