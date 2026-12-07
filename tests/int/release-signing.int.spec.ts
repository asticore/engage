import { generateKeyPairSync, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain .mjs installer script
import { checkManifestSignature } from '../../installer/scripts/install.mjs'

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
const manifest = Buffer.from('{"version":"1.0.0"}')
const sig = Buffer.from(sign(null, manifest, privateKey).toString('base64'))

describe('installer manifest signature', () => {
  it('verifies a good signature', () => {
    expect(checkManifestSignature(manifest, sig, { publicKey: pub, requireSigned: false })).toBe('verified')
  })
  it('rejects a tampered manifest', () => {
    expect(() => checkManifestSignature(Buffer.from('{"version":"9.9.9"}'), sig, { publicKey: pub, requireSigned: false })).toThrow(/invalid/)
  })
  it('rejects garbage signature', () => {
    expect(() => checkManifestSignature(manifest, Buffer.from('AAAA'), { publicKey: pub, requireSigned: true })).toThrow(/invalid/)
  })
  it('warns on unsigned unless required', () => {
    expect(checkManifestSignature(manifest, null, { publicKey: pub, requireSigned: false })).toBe('unsigned')
    expect(() => checkManifestSignature(manifest, null, { publicKey: pub, requireSigned: true })).toThrow(/not signed/)
  })
  it('skips when no key is pinned', () => {
    expect(checkManifestSignature(manifest, null, { publicKey: '', requireSigned: false })).toBe('unchecked')
    expect(() => checkManifestSignature(manifest, null, { publicKey: '', requireSigned: true })).toThrow(/no release public key/)
  })
})
