'use client'

/**
 * Spelling and grammar (English) from Harper, an open source checker that runs in the browser. Loaded from a
 * pinned jsDelivr release only when someone types, so nothing is added to the Worker and no text leaves the
 * device. When it cannot load, the built-in style checks and the browser's own spellcheck still work.
 */

import type { Issue } from './checks'

const BASE = 'https://cdn.jsdelivr.net/npm/harper.js@3.2.0/dist'

type HarperSuggestion = { get_replacement_text: () => string; kind: () => number }
type HarperLint = { span: () => { start: number; end: number }; lint_kind: () => string; message: () => string; suggestions: () => HarperSuggestion[] }
type Linter = { setup: () => Promise<void>; lint: (text: string, options?: object) => Promise<HarperLint[]>; importWords: (words: string[]) => Promise<void> }

let linter: Promise<Linter | null> | null = null

const load = (url: string): Promise<Record<string, unknown>> => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)

function start(): Promise<Linter | null> {
  linter ??= (async () => {
    try {
      const [core, wasm] = await Promise.all([load(`${BASE}/index.js`), load(`${BASE}/binary.js`)])
      const Ctor = core.WorkerLinter as new (init: { binary: unknown }) => Linter
      const made = new Ctor({ binary: wasm.binary })
      await made.setup()
      return made
    } catch {
      return null
    }
  })()
  return linter
}

export async function addWords(words: string[]): Promise<void> {
  if (words.length) await (await start())?.importWords(words)
}

/** Harper counts in characters (code points); the DOM counts in UTF-16 units. */
const utf16 = (chars: string[], index: number): number => chars.slice(0, index).join('').length

/** `SuggestionKind` in Harper: 0 replace, 1 remove, 2 insert after. */
export function fixText(found: string, kind: number, replacement: string): string {
  return kind === 1 ? '' : kind === 2 ? found + replacement : replacement
}

export async function harperIssues(text: string): Promise<Issue[]> {
  const ready = await start()
  if (!ready || !text.trim()) return []
  try {
    const lints = await ready.lint(text, { language: 'plaintext' })
    const chars = Array.from(text)
    return lints.map((lint) => {
      const span = lint.span()
      const from = utf16(chars, span.start)
      const to = utf16(chars, span.end)
      const kind = lint.lint_kind()
      return {
        start: from,
        end: to,
        kind: kind === 'Spelling' || kind === 'Typo' ? 'spelling' : ['Style', 'WordChoice', 'Readability', 'Enhancement', 'Redundancy'].includes(kind) ? 'clarity' : 'grammar',
        message: lint.message(),
        fixes: lint.suggestions().slice(0, 4).map((s) => fixText(text.slice(from, to), Number(s.kind()), s.get_replacement_text())),
      }
    })
  } catch {
    return []
  }
}
