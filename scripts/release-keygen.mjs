#!/usr/bin/env node
// One-time: makes an Ed25519 key pair for signing release manifests.
//   node scripts/release-keygen.mjs
// Save the PRIVATE PEM as the GitHub Actions secret RELEASE_SIGNING_KEY (never commit it).
// Put the PUBLIC value in RELEASE_PUBLIC_KEY in installer/scripts/install.mjs (and the installer template repo).
import { generateKeyPairSync } from 'node:crypto'

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
console.log('PUBLIC (base64 SPKI) -> RELEASE_PUBLIC_KEY:\n' + publicKey.export({ type: 'spki', format: 'der' }).toString('base64'))
console.log('\nPRIVATE (PEM) -> GitHub secret RELEASE_SIGNING_KEY:\n' + privateKey.export({ type: 'pkcs8', format: 'pem' }))
