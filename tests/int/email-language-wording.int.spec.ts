import { describe, expect, it } from 'vitest'

import { parseDesignSave } from '@/features/email/designerSave'
import { languageKey, readLanguageWording, removePatch, savePatch, splitKey, wordingFor } from '@/features/email/languageWording'
import { renderEmailTemplate } from '@/features/email/templateLoad'

const blocks = [{ type: 'text', text: 'Bonjour {{name}}', align: 'left' }] as never

describe('email wording per language', () => {
  it('splits a language key and rejects an unknown language', () => {
    expect(splitKey('accountReset')).toEqual({ base: 'accountReset', locale: null, valid: true })
    expect(splitKey('accountReset@fr')).toMatchObject({ base: 'accountReset', locale: 'fr', valid: true })
    expect(splitKey('accountReset@xx-nope').valid).toBe(false)
    expect(languageKey('accountReset', 'fr')).toBe('accountReset@fr')
  })

  it('saves, reads and removes one language version', () => {
    const saved = savePatch(null, 'fr', 'accountWelcome', 'Bienvenue', blocks)
    const stored = { languageWording: saved.languageWording }
    expect(wordingFor(stored, 'fr', 'accountWelcome')?.subject).toBe('Bienvenue')
    expect(wordingFor(stored, 'fr-CA', 'accountWelcome')?.subject).toBe('Bienvenue')
    expect(wordingFor(stored, 'de', 'accountWelcome')).toBeNull()
    expect(wordingFor(stored, null, 'accountWelcome')).toBeNull()
    const removed = removePatch(stored, 'fr', 'accountWelcome')
    expect(readLanguageWording({ languageWording: removed.languageWording })).toEqual({})
  })

  it('ignores a damaged stored value', () => {
    expect(readLanguageWording({ languageWording: 'not json' })).toEqual({})
    expect(readLanguageWording({ languageWording: { fr: { x: { subject: '', blocks: [] } } } })).toEqual({})
  })

  it('accepts a language key on save and refuses a bad one', () => {
    const ok = parseDesignSave({ kind: 'template', key: 'accountWelcome@fr', subject: 'Bienvenue', blocks })
    expect(ok.ok && ok.request.kind === 'template' && ok.request.locale).toBe('fr')
    expect(parseDesignSave({ kind: 'reset', key: 'accountWelcome@zz9' }).ok).toBe(false)
  })

  it('sends the owner version in the recipient language and the default otherwise', async () => {
    const stored = { languageWording: savePatch(null, 'fr', 'accountWelcome', 'Bienvenue', blocks).languageWording }
    const engine = { findGlobal: async () => stored }
    const fr = await renderEmailTemplate('accountWelcome', { name: 'Zoe' }, engine as never, 'fr')
    expect(fr.subject).toBe('Bienvenue')
    expect(fr.html).toContain('Bonjour Zoe')
    const en = await renderEmailTemplate('accountWelcome', { name: 'Zoe' }, engine as never, 'en')
    expect(en.subject).not.toBe('Bienvenue')
  })
})
