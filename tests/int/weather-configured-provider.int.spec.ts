import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/mapsWeather/store', () => ({ countWeatherCall: async () => {} }))

import { normaliseConfig } from '@/features/mapsWeather/config'
import { loadConfiguredWeather } from '@/features/weather/providers'

afterEach(() => vi.unstubAllGlobals())

function stubFetch(calls: string[]): void {
  vi.stubGlobal('fetch', async (url: string) => {
    calls.push(url)
    if (url.includes('geocoding')) return new Response(JSON.stringify({ results: [{ latitude: 1, longitude: 2, name: 'Swapville' }] }), { status: 200 })
    if (url.includes('weatherapi.com')) {
      return new Response(JSON.stringify({ location: { localtime: '2026-11-29 10:00' }, current: { temp_c: 18.4, condition: { code: 1000 }, wind_kph: 7 }, forecast: { forecastday: [{ date: '2026-11-29', day: { maxtemp_c: 20, mintemp_c: 11, condition: { code: 1000 } }, hour: [] }] } }), { status: 200 })
    }
    return new Response(JSON.stringify({ current: { temperature_2m: 21.6, weather_code: 3, wind_speed_10m: 9.2 }, daily: { time: ['2026-11-29'], weather_code: [0], temperature_2m_max: [25], temperature_2m_min: [15] } }), { status: 200 })
  })
}

describe('weather element follows the saved provider', () => {
  it('uses Open-Meteo by default and WeatherAPI once it is chosen with a key', async () => {
    const calls: string[] = []
    stubFetch(calls)
    const free = await loadConfiguredWeather(normaliseConfig({}), 'Swapville')
    expect(free?.now.temp).toBe(22)
    expect(calls.some((u) => u.includes('api.open-meteo.com'))).toBe(true)
    expect(calls.some((u) => u.includes('weatherapi.com'))).toBe(false)
    const keyed = await loadConfiguredWeather(normaliseConfig({ weather: { provider: 'weatherapi', weatherapiKey: 'wxkey12345678' } }), 'Swapville')
    expect(keyed?.now.temp).toBe(18)
    expect(calls.some((u) => u.includes('weatherapi.com') && u.includes('key=wxkey12345678'))).toBe(true)
  })
  it('falls back to Open-Meteo when the chosen provider has no key', async () => {
    const calls: string[] = []
    stubFetch(calls)
    const w = await loadConfiguredWeather(normaliseConfig({ weather: { provider: 'tomorrow' } }), 'Fallbackton')
    expect(w?.now.temp).toBe(22)
    expect(calls.some((u) => u.includes('tomorrow.io'))).toBe(false)
  })
  it('never puts the key in the returned page data', async () => {
    stubFetch([])
    const w = await loadConfiguredWeather(normaliseConfig({ weather: { provider: 'weatherapi', weatherapiKey: 'wxkey12345678' } }), 'Secretville')
    expect(JSON.stringify(w)).not.toContain('wxkey12345678')
  })
})
