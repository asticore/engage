/**
 * The Engage mascot: Matt's own husky picture, cut into layers (public/mascot) and put back together as an SVG
 * so the head, ears, eyes and mouth can move. Props and the medal are drawn on top. Do not add other people's
 * meme pictures here (Task 63as). All coordinates are pixels of the original cut-out, 490 by 748.
 *
 * An `eg-kira__*` class may animate `transform`, which overrides the attribute: never put both on one element.
 */
import { useId, type ReactNode } from 'react'

import type { Moment } from './captions'
import type { MascotPose } from './poses'

const LAYERS = ['body', 'head', 'ear-left', 'ear-right', 'iris-left', 'iris-right', 'lids', 'mouths'] as const
const layerUrl = (name: (typeof LAYERS)[number]) => `/mascot/${name}.webp`

/** Resolves once every layer can be drawn, so the mascot never appears in pieces. Rejects if one is missing. */
export function loadMascot(): Promise<unknown> {
  return Promise.all(
    LAYERS.map((name) => {
      const image = new Image()
      image.src = layerUrl(name)
      return image.decode?.()
    }),
  )
}

type Look = {
  eyes?: 'open' | 'wide' | 'happy' | 'wink'
  /** In front of the head, moving with it. */
  wear?: (id: string) => ReactNode
  /** Around the mascot, not moving with the head. */
  behind?: ReactNode
  front?: ReactNode
}

const LASH = { fill: 'none', stroke: '#2a1c17', strokeWidth: 9, strokeLinecap: 'round' as const }
const LEFT_SHUT = 'M130 290Q166 246 202 288'
const RIGHT_SHUT = 'M283 288Q320 246 356 290'

const sparkle = (x: number, y: number, r: number, fill: string) => (
  <path key={`${x}-${y}`} className="eg-kira__twinkle" fill={fill} d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} />
)
const heart = (x: number, y: number, s: number) => (
  <g key={`${x}-${y}`} className="eg-kira__float">
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 6C-4-4-18-2-14 9C-12 15-4 20 0 24C4 20 12 15 14 9C18-2 4-4 0 6Z" fill="#ff4b6b" />
      <path d="M-9 8Q-9 3-5 3" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.8} />
    </g>
  </g>
)
const note = (x: number, y: number, fill: string) => (
  <g key={`${x}-${y}`} className="eg-kira__float">
    <g transform={`translate(${x} ${y}) scale(2.4)`}>
      <ellipse cy={18} rx={6.5} ry={5} fill={fill} />
      <path d="M5 18V0L16 4" fill="none" stroke={fill} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  </g>
)

const LOOKS: Record<MascotPose, Look> = {
  dancing: { eyes: 'happy', behind: <>{note(-20, 170, '#fff')}{note(478, 90, '#ffc800')}{note(500, 330, '#fff')}</> },
  'mind-blown': {
    eyes: 'wide',
    behind: (
      <g className="eg-kira__burst">
        <path d="M245-90L282-6L352-70L350 24L444-6L392 76L490 90L396 132H94L0 90L98 76L46-6L140 24L138-70L208-6Z" fill="#ffc800" />
        <path d="M245-44L270 22L320-22L318 48L382 32L346 92H144L108 32L172 48L170-22L220 22Z" fill="#ff7a1a" />
      </g>
    ),
  },
  'chefs-kiss': {
    eyes: 'wink',
    wear: (id) => (
      <g>
        <path d="M168 122C108 116 108 34 176 40C186-22 304-22 314 40C382 34 382 116 322 122L318 190Q245 164 172 190Z" fill={`url(#${id}cloth)`} />
        <path d="M172 190L170 150Q245 126 320 150L318 190Q245 164 172 190Z" fill="#d5dbe8" />
        <path d="M206 116Q200 84 208 60M245 110V52M284 116Q290 84 282 60" fill="none" stroke="#c3cbdc" strokeWidth={6} strokeLinecap="round" />
      </g>
    ),
    front: <>{heart(452, 330, 2)}{heart(490, 220, 1.4)}</>,
  },
  'deal-with-it': {
    wear: (id) => (
      <g className="eg-kira__shades">
        <path d="M78 262L112 254M378 254L412 262" stroke="#15171f" strokeWidth={13} strokeLinecap="round" />
        <path d="M104 246Q166 232 228 246Q245 252 262 246Q324 232 386 246Q392 330 326 334Q274 336 262 276Q245 264 228 276Q216 336 164 334Q98 330 104 246Z" fill="#15171f" />
        <path d="M116 256Q166 244 217 256Q214 324 166 323Q116 320 116 256ZM273 256Q324 244 374 256Q374 320 324 323Q276 324 273 256Z" fill={`url(#${id}glass)`} />
        <path d="M130 264L162 260L136 304Q128 288 130 264ZM288 264L320 260L294 304Q286 288 288 264Z" fill="#fff" opacity={0.5} />
      </g>
    ),
  },
  flexing: {
    wear: (id) => (
      <g>
        <path d="M388 196L436 176L430 206L446 232L386 222Z" fill="#b81f2d" />
        <path d="M98 214Q245 122 392 214L396 178Q245 88 94 178Z" fill={`url(#${id}band)`} />
        <path d="M97 200Q245 108 393 200M95 190Q245 98 395 190" fill="none" stroke="#fff" strokeWidth={4} opacity={0.85} />
      </g>
    ),
    behind: <g className="eg-kira__twinkle" stroke="#ffc800" strokeWidth={13} strokeLinecap="round"><path d="M22 250L-24 226M12 320H-40M468 250L514 226M478 320H530M46 180L14 142M444 180L476 142" /></g>,
  },
  'party-hat': {
    wear: (id) => (
      <g>
        <path d="M178 176L262-34L322 168Q250 138 178 176Z" fill={`url(#${id}hat)`} />
        <path d="M206 102L288 54L296 82L190 142ZM250 152L309 122L322 168Q290 154 250 152Z" fill="#ffc800" opacity={0.9} />
        <path d="M178 176Q250 138 322 168" fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" />
        <circle cx={262} cy={-34} r={21} fill="#1cb0f6" /><circle cx={256} cy={-41} r={6} fill="#fff" opacity={0.7} />
      </g>
    ),
  },
  'happy-tears': {
    eyes: 'happy',
    wear: (id) => (
      <g className="eg-kira__tears" fill={`url(#${id}tear)`}>
        <path d="M138 300C116 334 104 356 101 384C99 396 92 406 92 418A17 17 0 0 0 126 418C126 406 119 398 121 386C125 358 138 336 152 306Z" />
        <path d="M352 300C374 334 386 356 389 384C391 396 398 406 398 418A17 17 0 0 1 364 418C364 406 371 398 369 386C365 358 352 336 338 306Z" />
        <path d="M100 410A8 8 0 0 0 100 424M372 410A8 8 0 0 0 372 424" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
      </g>
    ),
    front: <>{heart(16, 200, 1.6)}{heart(486, 250, 2)}</>,
  },
  rocket: {
    behind: <>{sparkle(-10, 120, 26, '#ffc800')}{sparkle(508, 180, 22, '#fff')}{sparkle(490, 420, 18, '#ffc800')}{sparkle(-16, 380, 16, '#fff')}</>,
    front: (
      <g>
        <ellipse cx={245} cy={300} rx={246} ry={312} fill="#bfe8ff" fillOpacity={0.1} stroke="#fff" strokeWidth={7} strokeOpacity={0.7} />
        <path d="M52 210Q86 96 170 46" fill="none" stroke="#fff" strokeWidth={20} strokeLinecap="round" opacity={0.85} />
        <path d="M44 270L46 252" stroke="#fff" strokeWidth={20} strokeLinecap="round" opacity={0.85} />
        <path d="M62 574Q245 672 428 574L446 622Q245 730 44 622Z" fill="#eef2fa" /><path d="M44 622Q245 730 446 622L450 636Q245 748 40 636Z" fill="#b7c2d6" />
      </g>
    ),
  },
  'all-fine': {
    eyes: 'wink',
    wear: (id) => (
      <g>
        <path d="M112 186C108 40 170-26 245-26C320-26 382 40 378 186Q245 116 112 186Z" fill={`url(#${id}band)`} />
        <path d="M245-26Q222 50 226 138M245-26Q268 50 264 138" fill="none" stroke="#a31824" strokeWidth={5} opacity={0.6} />
        <path d="M66 214Q56 188 104 174Q245 92 386 174Q434 188 424 214Q245 118 66 214Z" fill="#c9202f" />
        <path d="M245 26L292 44C294 88 276 114 245 128C214 114 196 88 198 44Z" fill={`url(#${id}gold)`} stroke="#b97700" strokeWidth={4} />
        <path d="M250 50C278 78 274 110 245 114C218 110 218 88 232 74C234 84 240 86 242 82C246 72 242 62 250 50Z" fill="#e5383b" />
      </g>
    ),
  },
}

/** The picture on the medal, by what was finished. Drawn in a 48 by 48 box. */
const ICONS: Record<Moment, ReactNode> = {
  publish: <path d="M12 5H29L38 14V43H12ZM28 6V15H37M18 23H32M18 30H32M18 37H27" />,
  product: <path d="M9 15H39L36 42H12ZM17 20V13A7 7 0 0 1 31 13V20" />,
  automation: <path d="M27 4L10 27H22L19 44L38 20H26Z" />,
  fixed: <path d="M8 25L19 36L41 12" strokeWidth={6.5} />,
  score: <path d="M9 40V28M19 40V20M29 40V25M39 40V9" strokeWidth={6} />,
  reply: <path d="M7 9H41V33H24L14 42V33H7ZM16 18H32M16 25H26" />,
  campaign: <path d="M6 12H42V37H6ZM7 13L24 27L41 13" />,
  sale: <path d="M24 5V43M34 14C32 9 16 8 15 16C14 25 34 22 34 32C34 40 16 40 14 33" />,
  level: <path d="M13 7H35V20A11 11 0 0 1 13 20ZM13 11H6C6 19 9 22 14 23M35 11H42C42 19 39 22 34 23M24 31V38M15 42H33" />,
  general: <path d="M24 5L29.5 17L43 18.5L33 27.5L36 41L24 34L12 41L15 27.5L5 18.5L18.5 17Z" />,
}

function Medal({ id, icon }: { id: string; icon: Moment }) {
  return (
    <g className="eg-kira__medal">
      <path d="M80 528L86 566L226 672L262 650Z" fill={`url(#${id}ribbonLeft)`} /><path d="M410 528L404 566L264 672L228 650Z" fill={`url(#${id}ribbonRight)`} />
      <path d="M81 541L83 551L238 667L247 660ZM409 541L407 551L252 667L243 660Z" fill="#fff" opacity={0.7} />
      <circle cx={245} cy={658} r={72} fill="#a86400" /><circle cx={245} cy={652} r={72} fill={`url(#${id}gold)`} />
      <circle cx={245} cy={652} r={72} fill="none" stroke="#c98500" strokeWidth={3} />
      <circle cx={245} cy={652} r={56} fill={`url(#${id}inner)`} stroke="#c98500" strokeWidth={4} />
      <g transform="translate(206.6 613.6) scale(1.6)" fill="none" strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round">
        <g stroke="#ffe99a" transform="translate(0 1.5)">{ICONS[icon]}</g><g stroke="#8a4b00">{ICONS[icon]}</g>
      </g>
      <g clipPath={`url(#${id}medal)`}><path className="eg-kira__shine" d="M145 740L205 570H237L177 740Z" fill="#fff" opacity={0.65} /></g>
    </g>
  )
}

function Eyes({ id, kind }: { id: string; kind: NonNullable<Look['eyes']> }) {
  const shut = (side: 'left' | 'right') => (
    <g key={side}>
      <image href={layerUrl('lids')} x={110} y={232} width={265} height={100} clipPath={`url(#${id}${side})`} />
      <path d={side === 'left' ? LEFT_SHUT : RIGHT_SHUT} {...LASH} />
    </g>
  )
  if (kind === 'happy') return <>{shut('left')}{shut('right')}</>
  const iris = (side: 'left' | 'right', x: number, y: number) => {
    const size = kind === 'wide' ? 34 : 52
    return <image href={layerUrl(`iris-${side}`)} x={x + (52 - size) / 2} y={y + (52 - size) / 2} width={size} height={size} />
  }
  return (
    <>
      <g clipPath={`url(#${id}eyes)`}>
        <g className="eg-kira__gaze">{iris('left', kind === 'wide' ? 140 : 148, 255)}{iris('right', kind === 'wide' ? 293 : 284, 254)}</g>
      </g>
      {kind === 'wink' && shut('right')}
      {kind !== 'wide' && <g className="eg-kira__blink">{shut('left')}{kind === 'open' && shut('right')}</g>}
    </>
  )
}

const stops = (...colours: string[]) => colours.map((c, i) => <stop key={c} offset={i / (colours.length - 1)} stopColor={c} />)

export function MascotArt({ pose, icon = 'general', className = '' }: { pose: MascotPose; icon?: Moment; className?: string }) {
  const id = useId()
  const { eyes = 'open', wear, behind, front } = LOOKS[pose]
  return (
    <svg className={`eg-kira eg-kira--${pose} ${className}`.trim()} viewBox="0 0 490 748" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}eyes`}><path d="M137 284C140 270 152 256 170 256C187 256 195 268 195 282C195 295 184 306 168 306.5C150 306 140 296 137 284ZM290 281C290 266 298 255.5 312 255.5C330 256 345 270 348 286C348 298 336 306.5 322 306.5C304 305 290 296 290 281Z" /></clipPath>
        <clipPath id={`${id}left`}><path d="M100 220H245V340H100Z" /></clipPath>
        <clipPath id={`${id}right`}><path d="M245 220H390V340H245Z" /></clipPath>
        <clipPath id={`${id}medal`}><circle cx={245} cy={652} r={72} /></clipPath>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="1">{stops('#fff3b0', '#ffc800', '#e09a00', '#ffd84d')}</linearGradient>
        <radialGradient id={`${id}inner`} cx=".35" cy=".3" r=".9">{stops('#ffe88a', '#ffc21a', '#e39b00')}</radialGradient>
        <linearGradient id={`${id}ribbonLeft`}>{stops('#0f5f8a', '#1899d6', '#1cb0f6')}</linearGradient>
        <linearGradient id={`${id}ribbonRight`}>{stops('#1cb0f6', '#1899d6', '#0f5f8a')}</linearGradient>
        <linearGradient id={`${id}cloth`}>{stops('#dfe4ee', '#ffffff', '#f6f8fc', '#c6cede')}</linearGradient>
        <linearGradient id={`${id}glass`} x1="0" y1="0" x2="0" y2="1">{stops('#0d1020', '#2b3157', '#5a4a8a')}</linearGradient>
        <linearGradient id={`${id}band`}>{stops('#b81f2d', '#ff5a5f', '#e5383b', '#a31824')}</linearGradient>
        <linearGradient id={`${id}hat`}>{stops('#8b3fd1', '#d99bff', '#a855f7', '#7430b3')}</linearGradient>
        <linearGradient id={`${id}tear`} x1="0" y1="0" x2="0" y2="1">{stops('#9fdcff', '#35b8ff', '#d8f2ff')}</linearGradient>
      </defs>
      <g className="eg-kira__enter">
        <g className="eg-kira__move">
          {behind}
          <image href={layerUrl('body')} y={490} width={490} height={258} />
          <g className="eg-kira__head">
            <image href={layerUrl('head')} width={490} height={748} />
            <svg x={100} y={410} width={290} height={270} viewBox="0 0 290 270">
              {/* Four frames side by side, open to nearly shut; the head itself is the fully open one. */}
              <image className="eg-kira__mouth" href={layerUrl('mouths')} width={1160} height={270} />
            </svg>
            <g className="eg-kira__ear-left"><image href={layerUrl('ear-left')} x={50} width={200} height={250} /></g>
            <g className="eg-kira__ear-right"><image href={layerUrl('ear-right')} x={240} width={200} height={250} /></g>
            <Eyes id={id} kind={eyes} />
            {wear?.(id)}
          </g>
          {front}
          <Medal id={id} icon={icon} />
        </g>
      </g>
    </svg>
  )
}
