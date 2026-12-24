/**
 * The built-in writing checks that need no model and no network: clarity, style, consistency, readability and
 * the AI-habit level. Pure: text in, issues out. Spelling and grammar come from Harper (engine.ts).
 */

import { scanSlop, slopDensity, STOCK_PHRASES } from '@/features/ai/writing/slop'
import { fleschScore } from '@/features/seo/analysis/readability'

export type IssueKind = 'spelling' | 'grammar' | 'clarity' | 'style'
export type Issue = { start: number; end: number; kind: IssueKind; message: string; fixes: string[] }

type PhraseRule = { phrases: Record<string, string>; kind: IssueKind; message: string }

const PHRASE_RULES: PhraseRule[] = [
  {
    kind: 'clarity',
    message: 'Wordy. Use the shorter form.',
    phrases: {
      'in order to': 'to', 'due to the fact that': 'because', 'at this point in time': 'now', 'in the event that': 'if', 'for the purpose of': 'for',
      'a large number of': 'many', 'a majority of': 'most', 'in spite of the fact that': 'although', 'with regard to': 'about', 'in regard to': 'about',
      'has the ability to': 'can', 'is able to': 'can', 'are able to': 'can', 'prior to': 'before', 'subsequent to': 'after', 'in close proximity to': 'near',
      'each and every': 'every', 'first and foremost': 'first', 'end result': 'result', 'free gift': 'gift', 'past history': 'history', 'utilize': 'use', 'utilise': 'use',
    },
  },
  {
    kind: 'style',
    message: 'Weak or filler word. Cut it or be specific.',
    phrases: { 'very': '', 'really': '', 'basically': '', 'actually': '', 'literally': '', 'quite': '', 'totally': '', 'just simply': 'simply' },
  },
  {
    kind: 'style',
    message: 'This wording can leave people out.',
    phrases: {
      'guys': 'everyone', 'mankind': 'humanity', 'manpower': 'staff', 'chairman': 'chair', 'policeman': 'police officer', 'fireman': 'firefighter',
      'salesman': 'salesperson', 'man-made': 'artificial', 'whitelist': 'allow list', 'blacklist': 'block list', 'sanity check': 'quick check',
      'crazy': 'surprising', 'the disabled': 'disabled people', 'the elderly': 'older people',
    },
  },
]

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const wholeWords = (s: string): RegExp => new RegExp(`(?<![\\p{L}\\p{N}'-])${escapeRegex(s)}(?![\\p{L}\\p{N}'-])`, 'giu')
const COMPILED = PHRASE_RULES.flatMap((rule) => Object.entries(rule.phrases).map(([phrase, fix]) => ({ re: wholeWords(phrase), fix, rule })))
const STOCK = STOCK_PHRASES.map((p) => ({ p, re: wholeWords(p) }))

const matchCase = (found: string, fix: string): string => (fix && found[0] !== found[0]!.toLowerCase() ? fix[0]!.toUpperCase() + fix.slice(1) : fix)

const PASSIVE = /\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w{3,}ed|done|made|given|taken|seen|known|shown|written|sent|built|held|sold|told|found|paid)\b/gi

const US_UK: [string, string][] = [
  ['color', 'colour'], ['favorite', 'favourite'], ['organize', 'organise'], ['organization', 'organisation'], ['center', 'centre'],
  ['customize', 'customise'], ['behavior', 'behaviour'], ['catalog', 'catalogue'], ['license', 'licence'], ['gray', 'grey'],
]

export type Sentence = { start: number; end: number; words: number }

export function sentences(text: string): Sentence[] {
  const out: Sentence[] = []
  for (const m of text.matchAll(/[^.!?\n]+[.!?]*/g)) {
    const lead = m[0].length - m[0].trimStart().length
    const words = m[0].split(/\s+/).filter(Boolean).length
    if (words) out.push({ start: m.index + lead, end: m.index + m[0].trimEnd().length, words })
  }
  return out
}

/** Clarity and style issues, in text order. */
export function styleIssues(text: string): Issue[] {
  const out: Issue[] = []
  const add = (start: number, length: number, kind: IssueKind, message: string, fixes: string[] = []) => out.push({ start, end: start + length, kind, message, fixes })
  for (const { re, fix, rule } of COMPILED) {
    for (const m of text.matchAll(re)) {
      // A cut takes the following space with it, so no double space is left behind.
      const extra = fix === '' && text[m.index + m[0].length] === ' ' ? 1 : 0
      add(m.index, m[0].length + extra, rule.kind, rule.message, [matchCase(m[0], fix)])
    }
  }
  for (const { p, re } of STOCK) for (const m of text.matchAll(re)) add(m.index, m[0].length, 'style', `"${p}" is a stock phrase. Say it plainly.`)
  for (const m of text.matchAll(PASSIVE)) add(m.index, m[0].length, 'clarity', 'Passive voice. Say who does it.')
  for (const m of text.matchAll(/(?<![\p{L}\p{N}'])(\p{L}+)(\s+\1)(?![\p{L}\p{N}'])/giu)) add(m.index, m[0].length, 'grammar', 'Repeated word.', [m[1]!])
  for (const m of text.matchAll(/(?<=\S) {2,}(?=\S)/g)) add(m.index, m[0].length, 'grammar', 'Extra space.', [' '])
  for (const m of text.matchAll(/ +(?=[,;:!?.](?:\s|$))/g)) add(m.index, m[0].length, 'grammar', 'No space before punctuation.', [''])
  for (const s of sentences(text)) if (s.words > 30) add(s.start, s.end - s.start, 'clarity', `Long sentence (${s.words} words). Split it.`)
  for (const [us, uk] of US_UK) {
    const a = [...text.matchAll(wholeWords(us))]
    const b = [...text.matchAll(wholeWords(uk))]
    if (!a.length || !b.length) continue
    const [minor, major] = a.length < b.length ? [a, uk] : [b, us]
    for (const m of minor) add(m.index, m[0].length, 'style', 'Spelled two ways in this text.', [matchCase(m[0], major)])
  }
  return out.sort((x, y) => x.start - y.start || x.end - y.end)
}

export type Report = {
  words: number
  /** Flesch reading ease, 0 to 100. Higher is easier. Null for very short text. */
  readability: number | null
  /** 0 to 100. Higher reads more like generic machine copy. A guide only. */
  aiLevel: number
  tone: string
  /** 0 to 100 overall. */
  score: number
}

export function toneOf(text: string): string {
  const words = Math.max(text.split(/\s+/).filter(Boolean).length, 1)
  const per = (re: RegExp) => ((text.match(re)?.length ?? 0) / words) * 100
  if (per(/!/g) > 3) return 'Excited'
  if (per(/\b(?:sorry|unfortunately|apologi[sz]e)\b/gi) > 1) return 'Apologetic'
  if (per(/\b(?:please|thank|thanks|welcome|happy|love|enjoy)\b/gi) > 2) return 'Friendly'
  if (per(/\b(?:therefore|however|regarding|accordingly|pursuant|hereby)\b/gi) > 1 || !/\b\w+'\w+\b/.test(text) && words > 40) return 'Formal'
  return 'Neutral'
}

export function report(text: string, issues: Issue[]): Report {
  const words = text.split(/\s+/).filter(Boolean)
  const count = sentences(text).length
  const readability = words.length >= 10 && count ? Math.max(0, Math.min(100, Math.round(fleschScore(words, count)))) : null
  const aiLevel = words.length >= 10 ? Math.min(100, Math.round(slopDensity(text) * 8 + scanSlop(text).findings.length * 4)) : 0
  const weight = issues.reduce((n, i) => n + (i.kind === 'spelling' || i.kind === 'grammar' ? 3 : 1), 0)
  const penalty = (weight / Math.max(words.length, 20)) * 100 + (readability !== null && readability < 50 ? (50 - readability) / 3 : 0)
  return { words: words.length, readability, aiLevel, tone: toneOf(text), score: Math.max(0, Math.round(100 - penalty)) }
}

/** The text with every first fix applied. Later overlapping issues are skipped. */
export function applyAll(text: string, issues: Issue[]): string {
  let out = ''
  let at = 0
  for (const issue of [...issues].sort((a, b) => a.start - b.start)) {
    if (!issue.fixes.length || issue.start < at) continue
    out += text.slice(at, issue.start) + issue.fixes[0]!
    at = issue.end
  }
  return out + text.slice(at)
}
