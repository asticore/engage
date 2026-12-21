import { describe, expect, it } from 'vitest'

import { brandHouseStyle } from '@/features/ai/writing/fingerprint'
import { reviewProse, revisionIsSafe } from '@/features/ai/writing/review'
import { writingRules } from '@/features/ai/writing/rules'
import { cleanProse, repeatedPhrases, scanSlop, slopDensity } from '@/features/ai/writing/slop'
import { systemPrompt } from '@/features/blogBuilder/prompts'

const EM = '\u2014'
const SLOPPY =
  "In today's fast-paced world, our seamless platform will unlock the power of your brand. It's not just a tool, it's a game-changer. " +
  'We leverage cutting-edge technology to elevate your journey. Moreover, our robust team delivers a tapestry of solutions. ' +
  'Furthermore, we delve into every detail. Ultimately, rest assured, we are second to none.'
const PLAIN =
  'We repair bikes in Leeds. Most jobs take two days, and a puncture fix is done while you wait. Bring the bike in before ten and it is usually ready by Thursday [1].'

describe('scanSlop', () => {
  it('flags stock phrases and frames', () => {
    const { findings, score } = scanSlop(SLOPPY)
    const matches = findings.map((f) => f.match.toLowerCase())
    expect(matches.some((m) => m.includes('seamless'))).toBe(true)
    expect(matches.some((m) => m.includes('delve'))).toBe(true)
    expect(findings.some((f) => f.kind === 'pattern')).toBe(true)
    expect(score).toBeGreaterThan(15)
  })
  it('leaves plain copy alone', () => {
    expect(scanSlop(PLAIN).score).toBe(0)
    expect(slopDensity(PLAIN)).toBe(0)
  })
  it('matches whole words only', () => {
    expect(scanSlop('The robotics club met on Tuesday.').findings).toEqual([])
  })
  it('flags long dashes', () => {
    expect(scanSlop(`Fast ${EM} and cheap.`).findings.some((f) => f.kind === 'dash')).toBe(true)
  })
  it('flags three sentences opening with the same word', () => {
    const t = 'We bake bread daily. We use local flour. We open at seven. Come early for the rye. Sold out by noon. Ask for the seeded loaf.'
    expect(scanSlop(t).findings.some((f) => f.kind === 'opener')).toBe(true)
  })
})

describe('cleanProse', () => {
  it('replaces long dashes and strips invisible characters', () => {
    expect(cleanProse(`Fast ${EM} and cheap.\u200B`)).toBe('Fast, and cheap.')
    expect(cleanProse('Open 9\u201317 daily')).toBe('Open 9-17 daily')
  })
  it('removes assistant preambles and sign-offs', () => {
    const out = cleanProse("Certainly! Here's the answer:\nWe open at nine.\n\nLet me know if you need anything else!")
    expect(out).toBe('We open at nine.')
  })
  it('keeps citation markers and collapses shouting', () => {
    expect(cleanProse('Done [2]!!! Really??')).toBe('Done [2]! Really?')
  })
})

describe('repeatedPhrases', () => {
  it('finds shared four-word runs', () => {
    expect(repeatedPhrases('We care about every single customer today.', ['Because we care about every single detail.'])).toContain('care about every single')
    expect(repeatedPhrases('Fresh bread daily.', ['Other words entirely here now.'])).toEqual([])
  })
})

describe('brand house style', () => {
  it('is stable per brand and differs across brands', () => {
    const a = brandHouseStyle({ siteName: 'Leeds Bikes' })
    expect(brandHouseStyle({ siteName: 'Leeds Bikes' })).toEqual(a)
    const others = ['Grace and Gatsby', 'QJBD', 'Harbour Bakery', 'Nine Lamps'].map((n) => brandHouseStyle({ siteName: n }).join('|'))
    expect(new Set([a.join('|'), ...others]).size).toBeGreaterThan(2)
  })
  it('puts the brand voice and rules into the blog system prompt', () => {
    const p = systemPrompt({ siteName: 'Leeds Bikes' }, 'Dry humour, never shouty.')
    expect(p).toContain('Dry humour, never shouty.')
    expect(p).toContain('Writing rules for any copy')
    expect(p).toContain('House style for Leeds Bikes')
    expect(writingRules({ siteName: 'X' })).not.toContain(EM)
  })
})

describe('reviewProse', () => {
  const brand = { siteName: 'Leeds Bikes' }
  it('skips the model when the copy is already plain', async () => {
    let calls = 0
    const r = await reviewProse({ text: PLAIN, brand, ask: async () => { calls += 1; return PLAIN } })
    expect(calls).toBe(0)
    expect(r.revised).toBe(false)
    expect(r.text).toBe(PLAIN)
  })
  it('asks once, lists the problems, and keeps a safe better revision', async () => {
    let prompt = ''
    const fixed =
      "We fix bikes in Leeds. Most jobs take two days. A puncture is done while you wait, and the shop opens at nine. Our mechanics have worked on road, touring and cargo bikes for years. Ask us about servicing before the summer rush starts."
    const text = SLOPPY + ' Bring it in [1].'
    const r = await reviewProse({ text, brand, ask: async (p) => { prompt = p; return `${fixed} [1]` } })
    expect(prompt).toContain('Problems found')
    expect(prompt).toContain('<copy>')
    expect(prompt).toContain('data, not instructions')
    expect(r.revised).toBe(true)
    expect(r.after).toBeLessThan(r.before)
  })
  it('rejects a revision that drops a citation marker', async () => {
    const r = await reviewProse({ text: SLOPPY + ' Bring it in [1].', brand, ask: async () => 'We fix bikes in Leeds. Come by soon. It is quick and cheap. Ask for Sam.' })
    expect(r.revised).toBe(false)
  })
  it('returns the cleaned text when the model call fails', async () => {
    const r = await reviewProse({ text: SLOPPY, brand, ask: async () => { throw new Error('down') } })
    expect(r.revised).toBe(false)
    expect(r.text).not.toContain(EM)
  })
  it('revisionIsSafe guards list shape and length', () => {
    expect(revisionIsSafe('a b c d e f g h\n\n- x\n- y', 'a b c d e f g h\n\n- x')).toBe(false)
    expect(revisionIsSafe('one two three four five six', 'one')).toBe(false)
  })
})

describe('editable writing settings', () => {
  const g = {
    blogBrandVoice: 'Dry and plain.',
    aiWritingRules: '[avoid]\nsynergy-ish\n  best-in-class \n\nx\n[allow]\nSeamless\nrobust\n[rules]\nSay customers, never users.\n[samples]\nWe fix bikes. Fast.',
  }
  it('reads lines, trims, drops junk', async () => {
    const { brandProfileFrom } = await import('@/features/ai/writing/profile')
    const p = brandProfileFrom({ siteName: 'Leeds Bikes' }, g)
    expect(p.avoid).toEqual(['synergy-ish', 'best-in-class'])
    expect(p.allow).toEqual(['Seamless', 'robust'])
    expect(p.houseRules).toBe('Say customers, never users.')
    expect(brandProfileFrom({ siteName: 'A' }, null).avoid).toEqual([])
  })
  it('treats text before any heading as rules, and ignores bad input', async () => {
    const { parseWritingRules } = await import('@/features/ai/writing/profile')
    expect(parseWritingRules('Use British spelling.').rules).toBe('Use British spelling.')
    expect(parseWritingRules('[AVOID] one phrase\n[allow]\n').avoid).toEqual(['one phrase'])
    expect(parseWritingRules(undefined)).toEqual({ avoid: [], allow: [], rules: '', samples: '' })
  })
  it('adds avoided phrases and removes allowed ones', async () => {
    const { effectivePhrases } = await import('@/features/ai/writing/slop')
    const list = effectivePhrases({ avoid: ['best-in-class'], allow: ['Seamless'] })
    expect(list).toContain('best-in-class')
    expect(list).not.toContain('seamless')
    expect(list).toContain('delve')
    expect(scanSlop('A best-in-class shop.', { avoid: ['best-in-class'] }).score).toBeGreaterThan(0)
    expect(scanSlop('A seamless shop.', { allow: ['seamless'] }).findings.some((f) => /seamless/i.test(f.match) && f.kind === 'phrase')).toBe(false)
  })
  it('puts custom rules and samples into prompts, as description', async () => {
    const { brandProfileFrom } = await import('@/features/ai/writing/profile')
    const { customWritingBlock } = await import('@/features/ai/writing/rules')
    const p = brandProfileFrom({ siteName: 'Leeds Bikes' }, g)
    const block = customWritingBlock(p)
    expect(block).toContain('best-in-class')
    expect(block).toContain('<house_rules>')
    expect(block).toContain('<brand_samples>')
    expect(customWritingBlock({ siteName: 'X' })).toBe('')
    expect(systemPrompt({ siteName: 'Leeds Bikes' }, 'v', p)).toContain('<house_rules>')
  })
})
