#!/usr/bin/env node
// Writes public/admin-static/strings/<locale>.json: the translations the static admin screens need.
// Screens mark text with AdminT('English text'). This script finds every marked string, matches it to
// an existing admin UI string with the same English text, and writes { "English text": "translation" }
// per language, so each file stays a few KB. Text with no match, or no translation in a language,
// is left out and shows in English.
//   node scripts/gen-static-strings.mjs          write the files
//   node scripts/gen-static-strings.mjs --check  exit 1 when the files are out of date
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tsImport } from 'tsx/esm/api'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const STATIC_DIR = path.join(ROOT, 'public/admin-static')
const DICT_DIR = path.join(ROOT, 'src/features/uiStrings/dictionaries')
const OUT = path.join(STATIC_DIR, 'strings')
const check = process.argv.includes('--check')

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'strings' ? [] : sourceFiles(full)
    return entry.name.endsWith('.js') ? [full] : []
  })
}

const marked = new Set()
for (const file of sourceFiles(STATIC_DIR)) {
  for (const match of fs.readFileSync(file, 'utf8').matchAll(/AdminT\('((?:[^'\\\n]|\\.)*)'\)/g)) marked.add(match[1].replace(/\\'/g, "'"))
}

const keys = (await tsImport(pathToFileURL(path.join(ROOT, 'src/features/uiStrings/keys.ts')).href, import.meta.url)).UI_STRING_SOURCE
const keyByEnglish = new Map()
for (const [key, value] of Object.entries(keys)) if (typeof value === 'string' && !keyByEnglish.has(value)) keyByEnglish.set(value, key)

const matched = [...marked].filter((text) => keyByEnglish.has(text)).sort()
const unmatched = [...marked].filter((text) => !keyByEnglish.has(text)).sort()

fs.mkdirSync(OUT, { recursive: true })
let stale = 0
const wanted = new Set()
for (const file of fs.readdirSync(DICT_DIR).filter((f) => f.endsWith('.ts') && f !== 'portal.ts' && f !== 'en.ts').sort()) {
  const locale = file.replace(/\.ts$/, '')
  const dict = (await tsImport(pathToFileURL(path.join(DICT_DIR, file)).href, import.meta.url)).default
  const table = {}
  for (const text of matched) {
    const translated = dict[keyByEnglish.get(text)]
    if (typeof translated === 'string' && translated !== '' && translated !== text) table[text] = translated
  }
  const json = JSON.stringify(table)
  const name = `${locale}.json`
  wanted.add(name)
  const target = path.join(OUT, name)
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== json) { console.error(`stale: ${locale}`); stale++ }
  } else fs.writeFileSync(target, json)
}
if (!check) for (const name of fs.readdirSync(OUT)) if (!wanted.has(name)) fs.rmSync(path.join(OUT, name))
if (check && stale) process.exit(1)
console.log(`${marked.size} marked strings, ${matched.length} with a translation source, ${unmatched.length} English only`)
if (!check && unmatched.length) console.log('English only:\n  ' + unmatched.join('\n  '))
