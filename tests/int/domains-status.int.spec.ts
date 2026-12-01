// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { adviceFor, checkDomainStatus } from '@/features/domains/status'

const doh = (types: number[]) => async () => new Response(JSON.stringify({ Status: 0, Answer: types.map((type) => ({ type })) }), { status: 200 })

describe('adviceFor', () => {
  it('maps the checks to a next step', () => {
    expect(adviceFor('missing', 'skipped', null)).toBe('addDns')
    expect(adviceFor('unknown', 'skipped', null)).toBe('unknown')
    expect(adviceFor('ok', 'pending', null)).toBe('waitCertificate')
    expect(adviceFor('ok', 'ok', 200)).toBe('ready')
    expect(adviceFor('ok', 'ok', 522)).toBe('checkWorker')
    expect(adviceFor('ok', 'error', null)).toBe('checkWorker')
  })
})

describe('checkDomainStatus', () => {
  it('no DNS answer records: add DNS, HTTPS is not tried', async () => {
    const result = await checkDomainStatus('a.example.com', doh([]))
    expect(result).toMatchObject({ dns: 'missing', https: 'skipped', advice: 'addDns' })
  })

  it('DNS ok and HTTPS answers: ready', async () => {
    const fetcher = async (url: string) => (url.includes('dns-query') ? doh([1])() : new Response(null, { status: 200 }))
    expect(await checkDomainStatus('a.example.com', fetcher)).toMatchObject({ dns: 'ok', https: 'ok', advice: 'ready' })
  })

  it('DNS ok and the secure connection fails: certificate pending', async () => {
    const fetcher = async (url: string) => {
      if (url.includes('dns-query')) return doh([1])()
      throw new Error('tls')
    }
    expect(await checkDomainStatus('a.example.com', fetcher)).toMatchObject({ https: 'pending', advice: 'waitCertificate' })
  })

  it('resolver unreachable: unknown', async () => {
    const fetcher = async () => {
      throw new Error('net')
    }
    expect(await checkDomainStatus('a.example.com', fetcher)).toMatchObject({ dns: 'unknown', advice: 'unknown' })
  })
})
