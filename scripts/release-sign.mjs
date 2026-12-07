#!/usr/bin/env node
// Signs a file with the Ed25519 key in $RELEASE_SIGNING_KEY (PEM). Writes the base64 signature.
//   node scripts/release-sign.mjs release/manifest.json release/manifest.json.sig
import { createPrivateKey, sign } from 'node:crypto'
import fs from 'node:fs'

const [input, output] = process.argv.slice(2)
if (!input || !output || !process.env.RELEASE_SIGNING_KEY) {
  console.error('Usage: RELEASE_SIGNING_KEY=<pem> node scripts/release-sign.mjs <file> <sig-file>')
  process.exit(1)
}
const key = createPrivateKey(process.env.RELEASE_SIGNING_KEY.replace(/\\n/g, '\n'))
fs.writeFileSync(output, sign(null, fs.readFileSync(input), key).toString('base64'))
console.log(`Signed ${input} -> ${output}`)
