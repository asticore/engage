import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { checkReferenceUpdates, loadReferences, parseReferences, referenceById } from '@/features/references/references'

describe('reference file', () => {
  it('ships shine, spark and engage-examples, all valid', () => {
    const ids = loadReferences().sources.map((s) => s.id)
    expect(ids).toEqual(['shine', 'spark', 'engage-examples'])
  })

  it('has the vendored shine copy in the repo', () => {
    const shine = referenceById('shine')!
    expect(shine.vendored).toBeTruthy()
    expect(readFileSync(join(process.cwd(), shine.vendored!), 'utf8')).toContain('@layer shine.tokens')
  })

  it('drops sources that are not https GitHub addresses', () => {
    const file = parseReferences({ sources: [{ id: 'bad', url: 'http://evil.example/x/y' }, { id: 'ok', url: 'https://github.com/a/b' }, null, 5] })
    expect(file.sources.map((s) => s.id)).toEqual(['ok'])
    expect(parseReferences(null).sources).toEqual([])
  })

  it('fails safe when GitHub is unreachable', async () => {
    const out = await checkReferenceUpdates(loadReferences(), async () => {
      throw new Error('offline')
    })
    expect(out).toHaveLength(3)
    expect(out.every((r) => r.outdated === false && r.error)).toBe(true)
  })

  it('flags a newer commit', async () => {
    const latest = 'a'.repeat(40)
    const out = await checkReferenceUpdates(loadReferences(), async () => ({ ok: true, json: async () => ({ sha: latest }) }))
    expect(out.find((r) => r.id === 'shine')?.outdated).toBe(true)
    expect(out.find((r) => r.id === 'engage-examples')?.outdated).toBe(false)
  })

  describe('commits feed first, API fallback', () => {
    const sha = 'b'.repeat(40)
    const one = parseReferences({ sources: [{ id: 'x', url: 'https://github.com/o/r', branch: 'main', commit: 'a'.repeat(40) }] })
    const feed = (commit: string) => `<feed><entry><id>tag:github.com,2008:Grit::Commit/${commit}</id></entry></feed>`
    const feedOk = (commit: string) => ({ ok: true, status: 200, json: async () => ({}), text: async () => feed(commit) })

    it('reads the newest commit from the feed and skips the API', async () => {
      const calls: string[] = []
      const out = await checkReferenceUpdates(one, async (url) => {
        calls.push(url)
        return feedOk(sha)
      })
      expect(calls).toEqual(['https://github.com/o/r/commits/main.atom'])
      expect(out[0]).toMatchObject({ latest: sha, outdated: true, error: null })
    })

    it('falls back to the API when the feed is not ok or has no commit', async () => {
      const calls: string[] = []
      const out = await checkReferenceUpdates(one, async (url) => {
        calls.push(url)
        if (url.endsWith('.atom')) return { ok: false, status: 500, json: async () => ({}), text: async () => '' }
        return { ok: true, json: async () => ({ sha }) }
      })
      expect(calls[1]).toBe('https://api.github.com/repos/o/r/commits/main')
      expect(out[0]).toMatchObject({ latest: sha, outdated: true, error: null })

      const noMatch = await checkReferenceUpdates(one, async (url) => (url.endsWith('.atom') ? feedOk('zz') : { ok: true, json: async () => ({ sha }) }))
      expect(noMatch[0]).toMatchObject({ latest: sha, error: null })
    })

    it('says GitHub is limiting requests on a 403 from the API', async () => {
      const out = await checkReferenceUpdates(one, async (url) => (url.endsWith('.atom') ? { ok: false, status: 404, json: async () => ({}) } : { ok: false, status: 403, json: async () => ({}) }))
      expect(out[0]).toMatchObject({ latest: null, outdated: false, error: 'GitHub is limiting requests right now. Try again in a few minutes.' })
    })

    it('says GitHub could not find the source on a 404 from the API', async () => {
      const out = await checkReferenceUpdates(one, async () => ({ ok: false, status: 404, json: async () => ({}) }))
      expect(out[0]).toMatchObject({ latest: null, error: 'GitHub could not find this source.' })
    })
  })
})
