// @vitest-environment node
/**
 * Task 63as: the game layer (points, streaks, celebrations) uses only art that Engage owns.
 * No famous meme pictures, no pictures loaded from other sites. Rule: docs/agent-reference.md section 7.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()
const IMAGE = /\.(png|apng|jpe?g|gif|webp|avif|svg|bmp|ico|mp4|webm|mov|riv|lottie)$/i
const CODE = /\.(tsx?|mts|css|json)$/i
const GAME_FILE = /reward|celebrat|mascot|streak|badge|trophy|confetti/i

/** Every picture shipped in public/ or the rewards code, and who made it. Add a line only for art that Engage owns. */
const OWNED_ART: Record<string, string> = {
  'public/asticore-icon.svg': 'Asticore logo',
  'public/engage-mark.svg': 'Engage logo',
  ...Object.fromEntries(
    ['body', 'ear-left', 'ear-right', 'head', 'iris-left', 'iris-right', 'lids', 'mouths'].map((name) => [
      `public/mascot/${name}.webp`,
      "Kira, cut from Matt's own picture",
    ]),
  ),
}

const MEMES =
  /distracted.?boyfriend|\bdrake\b|\bdoge\b|grumpy.?cat|success.?kid|woman.?yelling|expanding.?brain|pepe.?the|\btroll.?face|bad.?luck.?brian|hide.?the.?pain|\bharambe\b|\bwojak\b|surprised.?pikachu|\bboromir\b|\bnyan.?cat\b/i
const GIF_SITES = /giphy|tenor\.(com|co|googleapis)|imgflip|knowyourmeme|imgur|gfycat/i
/** Any address on another site; the SVG and XHTML namespaces are names, not requests. */
const OTHER_SITE = /(?:https?:)?\/\/(?!www\.w3\.org\/)[a-z0-9-]+(?:\.[a-z0-9-]+)+/i
const EMBEDDED_PICTURE = /data:(?:image\/(?!svg)|video\/)/i

function problems(text: string): string[] {
  const rules: [string, RegExp][] = [
    ['famous meme', MEMES],
    ['GIF site', GIF_SITES],
    ['address on another site', OTHER_SITE],
    ['embedded picture', EMBEDDED_PICTURE],
  ]
  return rules.filter(([, rule]) => rule.test(text)).map(([name]) => name)
}

function filesIn(dir: string): string[] {
  return readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
}

const rewards = filesIn('src/features/rewards')
const gameCode = [...rewards, ...filesIn('src/admin').filter((file) => GAME_FILE.test(basename(file)))].filter((file) => CODE.test(file))
const pictures = [...filesIn('public').filter((file) => !file.startsWith('public/vendor/')), ...rewards].filter((file) => IMAGE.test(file))

describe('game layer art', () => {
  it('ships only pictures whose owner is written down', () => {
    expect(pictures).toContain('public/engage-mark.svg')
    expect(pictures.filter((file) => !OWNED_ART[file])).toEqual([])
  })

  it('uses no famous memes, GIF sites, outside addresses or embedded pictures', () => {
    expect(gameCode).toContain('src/features/rewards/gate.ts')
    const found = gameCode.map((file) => [file, problems(`${file}\n${readFileSync(join(root, file), 'utf8')}`)] as const)
    expect(found.filter(([, list]) => list.length)).toEqual([])
  })

  it.each([
    ['<img src="/memes/distracted-boyfriend.jpg">', 'famous meme'],
    ["const pose = 'doge'", 'famous meme'],
    ['https://media.giphy.com/media/x/giphy.gif', 'GIF site'],
    ['background: url(//cdn.example.com/a.png)', 'address on another site'],
    ['<img src="data:image/png;base64,AAAA">', 'embedded picture'],
  ])('catches %s', (text, problem) => {
    expect(problems(text)).toContain(problem)
  })

  it('allows the mascot in a classic format', () => {
    expect(problems('<svg xmlns="http://www.w3.org/2000/svg"><image href="/mascot/head.webp" /></svg> // One does not simply...')).toEqual([])
  })
})
