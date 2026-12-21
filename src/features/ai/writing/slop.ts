/**
 * Spots the habits that make machine-written copy read as generic, and removes the mechanical ones.
 * Pure: text in, findings or text out. The same checks run on every AI copy task, manual or automatic.
 *
 * This is a quality pass, not a trick against any detector: it removes stock phrasing and flat rhythm so
 * the copy sounds like the brand it is for. Facts, links, numbers and citation markers are never touched.
 */

const EM = '\u2014'
const EN = '\u2013'

export type SlopKind = 'phrase' | 'pattern' | 'dash' | 'rhythm' | 'opener' | 'repeat'
export type SlopFinding = { kind: SlopKind; match: string; hint: string; weight: number }

/** Stock words and phrases that signal filler. Matched case-insensitively on word boundaries. */
export const STOCK_PHRASES: readonly string[] = [
  'delve', 'tapestry', 'testament to', 'in today\'s fast-paced', 'in the ever-evolving', 'ever-changing landscape',
  'digital landscape', 'unlock the power', 'unleash', 'elevate your', 'game-changer', 'game changer', 'seamless',
  'seamlessly', 'cutting-edge', 'state-of-the-art', 'robust', 'leverage', 'navigate the complexities',
  'it\'s important to note', 'it is important to note', 'it\'s worth noting', 'it is worth noting', 'in conclusion',
  'in summary', 'look no further', 'to the next level', 'dive into', 'deep dive', 'embark on', 'realm of', 'beacon of',
  'vibrant', 'bustling', 'nestled', 'treasure trove', 'at the end of the day', 'moreover', 'furthermore',
  'boasts', 'pivotal', 'meticulous', 'meticulously', 'holistic', 'synergy', 'paradigm', 'a myriad of', 'plethora',
  'rest assured', 'second to none', 'one-stop shop', 'one-stop-shop', 'whether you\'re', 'in the world of',
  'stands as a', 'serves as a', 'underscores', 'fostering', 'a journey', 'your journey', 'transformative',
  'empower', 'streamline', 'tailored to your needs', 'take it to the next level', 'passion for excellence',
  'commitment to excellence', 'i hope this helps', 'feel free to', 'as an ai', 'i\'m here to help', 'certainly!',
]

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const phraseRe = (p: string): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(p)}(?![\\p{L}\\p{N}])`, 'giu')
const DEFAULT_RES = STOCK_PHRASES.map((p) => ({ p, re: phraseRe(p) }))

/** Per-brand changes to the shipped phrase list: extra phrases to avoid, shipped phrases to allow. */
export type PhraseOptions = { avoid?: string[]; allow?: string[] }

/** The effective phrase list. The shipped list comes from the code, so a release updates it; edits only add or allow. */
export function effectivePhrases(options: PhraseOptions = {}): string[] {
  const allow = new Set((options.allow ?? []).map((p) => p.trim().toLowerCase()).filter(Boolean))
  const extra = (options.avoid ?? []).map((p) => p.trim()).filter((p) => p.length >= 2 && p.length <= 80)
  const all = [...STOCK_PHRASES.filter((p) => !allow.has(p.toLowerCase())), ...extra]
  return [...new Set(all.map((p) => p.toLowerCase()))]
}

const phraseMatchers = (options: PhraseOptions = {}): { p: string; re: RegExp }[] =>
  !options.avoid?.length && !options.allow?.length ? DEFAULT_RES : effectivePhrases(options).map((p) => ({ p, re: phraseRe(p) }))

const PATTERNS: { re: RegExp; hint: string; weight: number }[] = [
  { re: /\b(?:it'?s|this is|that'?s) not (?:just|only|merely|about)\b[^.!?\n]{0,80}[,;]\s*(?:it'?s|but|this is)\b/gi, hint: 'Cut the "not just X, but Y" frame. State Y.', weight: 3 },
  { re: /\bnot (?:just|only|merely) [^.!?\n]{1,60}, but (?:also )?/gi, hint: 'Cut the "not only X but Y" frame. State Y.', weight: 3 },
  { re: /^(?:in today'?s|in a world where|in an age of|imagine a world)\b/gim, hint: 'Cut the scene-setting opener. Start with the point.', weight: 3 },
  { re: /^(?:looking for|searching for|want to|ready to|are you)\b[^.!?\n]{0,80}\?/gim, hint: 'Cut the rhetorical question opener. Start with the answer.', weight: 2 },
  { re: /\b(?:ultimately|overall|in essence|essentially),\s/gi, hint: 'Cut the wrap-up filler word.', weight: 1 },
  { re: /(?:^|\n)\s*(?:so,? )?(?:whether|if) you(?:'re| are) (?:a|an|looking|just)\b[^.!?\n]*\bor\b/gi, hint: 'Cut the "whether you are A or B" sentence. Say who it is for.', weight: 2 },
  { re: /(?:^|\n)\s*(?:let me know|feel free|i hope|hope this|happy to help)[^\n]*/gi, hint: 'Cut the assistant sign-off.', weight: 3 },
  { re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, hint: 'No emoji unless the brand voice asks for them.', weight: 1 },
]

const sentencesOf = (text: string): string[] =>
  text
    .replace(/\[\d+\]/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 2)

const wordCount = (s: string): number => s.split(/\s+/).filter(Boolean).length

/** Findings for one piece of prose. A higher total weight means more generic. */
export function scanSlop(text: string, options: PhraseOptions = {}): { findings: SlopFinding[]; score: number } {
  const findings: SlopFinding[] = []
  for (const { p, re } of phraseMatchers(options)) {
    re.lastIndex = 0
    const hits = text.match(re)
    if (hits) findings.push({ kind: 'phrase', match: hits[0]!, hint: `Replace "${p}" with a plain, specific word.`, weight: 2 * Math.min(hits.length, 3) })
  }
  for (const { re, hint, weight } of PATTERNS) {
    re.lastIndex = 0
    const hits = text.match(re)
    if (hits) findings.push({ kind: 'pattern', match: hits[0]!.trim().slice(0, 80), hint, weight: weight * Math.min(hits.length, 3) })
  }
  const dashes = (text.match(new RegExp(`[${EM}${EN}]`, 'g')) ?? []).length
  if (dashes > 0) findings.push({ kind: 'dash', match: EM, hint: 'Use commas, colons or full stops instead of long dashes.', weight: Math.min(dashes, 4) })

  const sentences = sentencesOf(text)
  if (sentences.length >= 6) {
    const lengths = sentences.map(wordCount)
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length
    const sd = Math.sqrt(lengths.reduce((a, b) => a + (b - mean) ** 2, 0) / lengths.length)
    if (mean > 0 && sd / mean < 0.3) findings.push({ kind: 'rhythm', match: `${mean.toFixed(0)} words each`, hint: 'Sentences are all about the same length. Mix short and long.', weight: 2 })
    let run = 1
    for (let i = 1; i < sentences.length; i += 1) {
      const a = sentences[i]!.split(/\s+/)[0]!.toLowerCase()
      const b = sentences[i - 1]!.split(/\s+/)[0]!.toLowerCase()
      run = a === b ? run + 1 : 1
      if (run === 3) {
        findings.push({ kind: 'opener', match: a, hint: `Three sentences in a row start with "${a}". Vary the openings.`, weight: 2 })
        break
      }
    }
  }
  return { findings, score: findings.reduce((n, f) => n + f.weight, 0) }
}

/** Score per 100 words, so a long post is not judged harder than a short one. */
export function slopDensity(text: string, options: PhraseOptions = {}): number {
  const words = Math.max(wordCount(text), 1)
  return (scanSlop(text, options).score / words) * 100
}

/**
 * Mechanical fixes only: invisible characters, long dashes, assistant preambles and sign-offs, shouting.
 * Never rewrites words, so facts and citation markers survive.
 */
export function cleanProse(text: string): string {
  let out = text
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')
    .replace(/\r\n?/g, '\n')
  out = out.replace(new RegExp(`\\s*[${EM}]\\s*`, 'g'), ', ').replace(new RegExp(`(\\d)\\s*${EN}\\s*(\\d)`, 'g'), '$1-$2').replace(new RegExp(`\\s*${EN}\\s*`, 'g'), ', ')
  out = out.replace(/,\s*,/g, ',').replace(/,\s*([.!?:;])/g, '$1')
  out = out.replace(/^\s*(?:certainly|sure|absolutely|of course|great question)[!.,:]\s*(?:here(?:'s| is)[^\n]*\n+)?/i, '')
  out = out.replace(/\n+\s*(?:let me know|feel free|i hope this|hope this helps)[^\n]*$/i, '')
  out = out.replace(/!{2,}/g, '!').replace(/\?{2,}/g, '?')
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Long runs of words (four-word shingles) a text shares with recent texts from the same brand. */
export function repeatedPhrases(text: string, recent: string[], max = 6): string[] {
  const grams = (s: string): string[] => {
    const w = s.toLowerCase().replace(/\[\d+\]/g, '').split(/[^\p{L}\p{N}']+/u).filter(Boolean)
    const out: string[] = []
    for (let i = 0; i + 4 <= w.length; i += 1) out.push(w.slice(i, i + 4).join(' '))
    return out
  }
  const seen = new Set(recent.flatMap(grams))
  const hits = new Set<string>()
  for (const g of grams(text)) if (seen.has(g)) hits.add(g)
  return [...hits].slice(0, max)
}
