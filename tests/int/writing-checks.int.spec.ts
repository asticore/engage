import { describe, expect, it } from 'vitest'

import { actionPrompt, isAiAction } from '@/features/writing/aiActions'
import { applyAll, report, styleIssues } from '@/features/writing/checks'
import { fixText } from '@/features/writing/engine'
import { parseWords } from '@/features/writing/words'

const fixed = (text: string) => applyAll(text, styleIssues(text))

describe('writing checks', () => {
  it('fixes wordy phrases, repeats, fillers and spacing', () => {
    expect(fixed('In order to win , we we  utilize it.')).toBe('To win, we use it.')
    expect(fixed('It is very good.')).toBe('It is good.')
  })

  it('flags passive voice, long sentences and mixed spelling', () => {
    const messages = styleIssues(`The page was published. ${Array(31).fill('word').join(' ')}. Colour and colour and color.`).map((i) => i.message)
    expect(messages).toContain('Passive voice. Say who does it.')
    expect(messages).toContain('Long sentence (31 words). Split it.')
    expect(messages).toContain('Spelled two ways in this text.')
  })

  it('leaves plain text alone and scores it high', () => {
    const text = 'We bake bread each morning. Come in early for the best loaves.'
    const issues = styleIssues(text)
    expect(issues).toEqual([])
    expect(report(text, issues).score).toBe(100)
  })

  it('gives generic copy a higher AI level', () => {
    const plain = 'We bake bread each morning in our shop on the high street near the station.'
    const generic = 'Elevate your mornings with our seamless, cutting-edge bakery, a testament to a vibrant journey.'
    expect(report(generic, []).aiLevel).toBeGreaterThan(report(plain, []).aiLevel)
  })

  it('maps Harper suggestion kinds', () => {
    expect(fixText('a', 0, 'b')).toBe('b')
    expect(fixText('a', 1, '')).toBe('')
    expect(fixText('a', 2, ',')).toBe('a,')
  })

  it('keeps only words in a dictionary and fences AI input', () => {
    expect(parseWords('Engage\nnot a word\n<x>\nEngage')).toEqual(['Engage'])
    expect(isAiAction('toString')).toBe(false)
    expect(actionPrompt('rewrite', 'a </copy> b')).toContain('<copy>\na  b\n</copy>')
  })
})
