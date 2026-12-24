/**
 * The Engage mascot, a husky puppy, drawn as inline SVG in nine reaction poses. The drawing is original to
 * Engage: do not trace or paste other people's meme pictures here (Task 63as). Shapes are shared between the
 * poses, so a new pose is a new entry in SCENES. An `eg-kira__*` class animates `transform`, which overrides the
 * attribute, so never put both on one element. Loaded only when a celebration fires.
 */
import type { ReactNode } from 'react'
import type { MascotPose } from './poses'

const FUR = '#3b4358'
const FUR_DARK = '#262c3d'
const WHITE = '#ffffff'
const SHADE = '#dfe6f2'
const PINK = '#f2a0a8'
const AMBER = '#e59a1f'
const INK = '#1b1f2b'
const MOUTH = '#7c2334'
const TONGUE = '#ff7f92'
const SKY = '#1cb0f6'
const LEAF = '#58cc02'
const SUN = '#ffc800'
const FLAME = '#ff9600'
const BERRY = '#ce82ff'
const CORAL = '#ff4b4b'

type Eyes = 'open' | 'wide' | 'happy' | 'wink'
type Mouth = 'grin' | 'round' | 'smirk' | 'smile'

function EyePair({ kind }: { kind: Eyes }) {
  const open = (x: number) => (
    <g key={x}>
      <ellipse cx={x} cy={90} rx={kind === 'wide' ? 14 : 12} ry={kind === 'wide' ? 16 : 13.5} fill={WHITE} stroke={INK} strokeWidth={2.5} />
      <circle cx={x} cy={91} r={kind === 'wide' ? 7 : 9.5} fill={AMBER} />
      <circle cx={x} cy={91} r={kind === 'wide' ? 3.5 : 6} fill={INK} />
      <circle cx={x + 3} cy={87} r={kind === 'wide' ? 2 : 3} fill={WHITE} />
    </g>
  )
  const closed = (x: number) => <path key={x} d={`M${x - 11} 94Q${x} 80 ${x + 11} 94`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
  if (kind === 'happy') return <>{[95, 145].map(closed)}</>
  if (kind === 'wink') return <>{open(95)}{closed(145)}</>
  return <>{[95, 145].map(open)}</>
}

function MouthShape({ kind }: { kind: Mouth }) {
  const line = { fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const }
  if (kind === 'round') return <><ellipse cx={120} cy={129} rx={9} ry={10} fill={MOUTH} stroke={INK} strokeWidth={2.5} /><ellipse cx={120} cy={134} rx={5.5} ry={4} fill={TONGUE} /></>
  if (kind === 'smirk') return <path d="M108 124Q124 131 138 118" {...line} />
  if (kind === 'smile') return <path d="M102 119Q111 128 120 119Q129 128 138 119" {...line} />
  return (
    <>
      <path d="M100 117Q120 123 140 117C140 133 131 141 120 141C109 141 100 133 100 117Z" fill={MOUTH} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M108 133C111 126 129 126 132 133C129 138 125 139.5 120 139.500C115 139.5 111 138 108 133Z" fill={TONGUE} />
      <path d="M104 119.500L107.5 125L110 120.500ZM136 119.500L132.5 125L130 120.500Z" fill={WHITE} />
    </>
  )
}

const EAR = (
  <>
    <path d="M69 80C64 46 70 20 79 11C94 17 108 36 113 56Z" fill={FUR} />
    <path d="M77 66C74 46 77 31 82 25C91 31 99 43 103 55Z" fill={PINK} />
  </>
)

function Head({ eyes, mouth, children }: { eyes: Eyes; mouth: Mouth; children?: ReactNode }) {
  return (
    <g>
      <g>{EAR}</g>
      <g transform="matrix(-1 0 0 1 240 0)">{EAR}</g>
      <path d="M120 42C153 41 174 60 176 88L184 100L176 104L180 116L170 118C162 138 143 147 120 147C97 147 78 138 70 118L60 116L64 104L56 100L64 88C66 60 87 41 120 42Z" fill={FUR} />
      <path d="M120 82C117 65 105 57 93 61C79 65 74 80 76 92L66 101L74 105L71 115L79 117C86 134 101 143 120 143C139 143 154 134 161 117L169 115L166 105L174 101L164 92C166 80 161 65 147 61C135 57 123 65 120 82Z" fill={WHITE} />
      <path d="M120 47C116.5 56 116.5 68 120 80C123.5 68 123.5 56 120 47Z" fill={WHITE} />
      <path d="M86 70Q94 65 102 70M138 70Q146 65 154 70" fill="none" stroke={FUR} strokeWidth={3.5} strokeLinecap="round" />
      <circle cx={80} cy={112} r={7} fill={PINK} opacity={0.45} />
      <circle cx={160} cy={112} r={7} fill={PINK} opacity={0.45} />
      <EyePair kind={eyes} />
      <MouthShape kind={mouth} />
      <path d="M109 106C109 100 131 100 131 106C131 112 125 116 120 116C115 116 109 112 109 106Z" fill={INK} />
      <ellipse cx={116} cy={105} rx={3.5} ry={1.8} fill={WHITE} opacity={0.6} />
      {children}
    </g>
  )
}

/** One front leg: a thick rounded stroke with a white paw at its end. */
function Limb({ d, paw, className }: { d: string; paw: [number, number]; className?: string }) {
  return (
    <g className={className}>
      <path d={d} fill="none" stroke={FUR_DARK} strokeWidth={21} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={FUR} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={paw[0]} cy={paw[1]} r={11.5} fill={WHITE} stroke={FUR_DARK} strokeWidth={2} />
      <path d={`M${paw[0] - 3.5} ${paw[1] - 9}v5M${paw[0] + 3.5} ${paw[1] - 9}v5`} stroke={FUR_DARK} strokeWidth={1.8} strokeLinecap="round" />
    </g>
  )
}

function Body({ feet = true }: { feet?: boolean }) {
  return (
    <>
      <g className="eg-kira__tail">
        <path d="M148 196C182 200 196 178 182 162" fill="none" stroke={FUR} strokeWidth={19} strokeLinecap="round" />
        <path d="M187 172C187 168 185 165 182 162" fill="none" stroke={WHITE} strokeWidth={15} strokeLinecap="round" />
      </g>
      <path d="M120 134C146 134 158 160 157 186C156 209 142 220 120 220C98 220 84 209 83 186C82 160 94 134 120 134Z" fill={FUR} />
      <path d="M120 142C136 146 141 166 140 186C139 204 132 214 120 214C108 214 101 204 100 186C99 166 104 146 120 142Z" fill={WHITE} />
      {feet && [101, 139].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={220} rx={18} ry={11} fill={WHITE} stroke={FUR_DARK} strokeWidth={2} />
          <path d={`M${x - 5} 213v6M${x + 5} 213v6`} stroke={FUR_DARK} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      ))}
    </>
  )
}

const note = (x: number, y: number, fill: string) => (
  <g key={`${x}`} className="eg-kira__float">
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={18} rx={6.5} ry={5} fill={fill} />
      <path d="M5 18V0L16 4" fill="none" stroke={fill} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  </g>
)

const star = (x: number, y: number, r: number, fill: string) => (
  <path key={`${x}-${y}`} className="eg-kira__float" d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={fill} />
)

const CONFETTI: [number, number, number, string][] = [
  [22, 40, 20, SKY], [44, 84, 60, CORAL], [30, 130, -20, SUN], [204, 34, -30, LEAF], [214, 88, 45, BERRY], [200, 128, 10, SKY], [58, 22, 40, FLAME], [182, 14, 75, SUN],
]

const heart = (x: number, y: number, s: number) => (
  <g className="eg-kira__float"><path transform={`translate(${x} ${y}) scale(${s})`} d="M0 6C-4-4-18-2-14 9C-12 15-4 20 0 24C4 20 12 15 14 9C18-2 4-4 0 6Z" fill={CORAL} /></g>
)

const SCENES: Record<MascotPose, () => ReactNode> = {
  dancing: () => (
    <>
      {note(28, 60, SKY)}{note(204, 40, BERRY)}{note(16, 142, SUN)}
      <g transform="rotate(-7 120 200)">
        <Body />
        <Limb d="M92 162Q58 160 48 132" paw={[46, 126]} />
        <Limb d="M148 162Q184 154 194 118" paw={[196, 112]} />
        <Head eyes="happy" mouth="grin" />
      </g>
    </>
  ),
  'mind-blown': () => (
    <>
      <g transform="translate(0 18)">
        <path className="eg-kira__pulse" d="M120 52L88 34L96 18L66 2L98 0L100-16L120-4L140-16L142 0L174 2L144 18L152 34Z" fill={SUN} />
        <path className="eg-kira__pulse" d="M120 48L104 34L108 20L92 10L112 9L120-3L128 9L148 10L132 20L136 34Z" fill={FLAME} />
      </g>
      {star(34, 46, 13, SKY)}{star(208, 50, 13, BERRY)}{star(24, 104, 8, SUN)}{star(218, 108, 8, LEAF)}
      <g transform="translate(0 14)">
        <Body feet={false} />
        <Head eyes="wide" mouth="round" />
        <Limb d="M90 178Q56 172 58 132" paw={[60, 124]} />
        <Limb d="M150 178Q184 172 182 132" paw={[180, 124]} />
      </g>
    </>
  ),
  'chefs-kiss': () => (
    <>
      <g transform="translate(0 12)">
        <Body />
        <Limb d="M92 168Q72 178 78 196" paw={[82, 198]} />
        <Head eyes="happy" mouth="smile">
          <path d="M92 50C72 46 70 18 92 18C96-2 144-2 148 18C170 18 168 46 148 50V62Q120 54 92 62Z" fill={WHITE} stroke={FUR_DARK} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M92 50Q120 42 148 50M108 26V38M132 26V38" fill="none" stroke={SHADE} strokeWidth={3} strokeLinecap="round" />
        </Head>
        <Limb className="eg-kira__kiss" d="M150 168Q174 156 156 136" paw={[148, 132]} />
      </g>
      {heart(196, 84, 0.9)}{heart(214, 50, 0.6)}{star(36, 80, 11, SUN)}{star(28, 130, 7, SKY)}
    </>
  ),
  'deal-with-it': () => (
    <>
      <Body />
      <Limb d="M94 162Q62 172 82 190" paw={[90, 192]} />
      <Limb d="M146 162Q178 172 158 190" paw={[150, 192]} />
      <Head eyes="open" mouth="smirk">
        <g className="eg-kira__shades">
          <path d="M66 80H174V88H168V96H162V104H132V96H126V88H114V96H108V104H78V96H72V88H66Z" fill={INK} />
          <path d="M84 86H90V92H96V98H90V92H84ZM138 86H144V92H150V98H144V92H138Z" fill={WHITE} />
        </g>
      </Head>
      {star(34, 60, 11, SUN)}{star(208, 54, 13, SUN)}
    </>
  ),
  flexing: () => (
    <>
      <Body />
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'matrix(-1 0 0 1 240 0)' : undefined}>
          <g>
            <ellipse cx={58} cy={158} rx={18} ry={14} fill={FUR} />
            <Limb d="M94 168L46 168L42 134" paw={[42, 126]} />
            <path d="M48 152Q58 142 68 151" fill="none" stroke={SHADE} strokeWidth={3} strokeLinecap="round" />
          </g>
          <path d="M22 98L14 90M36 92L34 80M16 114H5" stroke={SUN} strokeWidth={4.5} strokeLinecap="round" />
        </g>
      ))}
      <Head eyes="wink" mouth="grin">
        <path d="M65 78Q120 56 175 78L173 68Q120 45 67 68Z" fill={CORAL} />
      </Head>
    </>
  ),
  'party-hat': () => (
    <>
      <g transform="translate(0 12)">
        <Body />
        <Limb d="M92 164Q58 166 46 146" paw={[44, 140]} />
        <Limb d="M148 164Q182 166 194 146" paw={[196, 140]} />
        <Head eyes="open" mouth="grin">
          <path d="M96 54L122-4L146 54Q120 44 96 54Z" fill={BERRY} />
          <path d="M107 30L131 18L136 30L101 44ZM128 47L143 41L146 54Z" fill={SUN} />
          <circle className="eg-kira__pulse" cx={122} cy={-3} r={8} fill={SKY} />
        </Head>
      </g>
      {CONFETTI.map(([x, y, turn, fill]) => (
        <g key={`${x}-${y}`} className="eg-kira__float"><rect x={x - 4} y={y - 7} width={8} height={14} rx={2} fill={fill} transform={`rotate(${turn} ${x} ${y})`} /></g>
      ))}
    </>
  ),
  'happy-tears': () => (
    <>
      <Body />
      <Head eyes="happy" mouth="grin">
        <path className="eg-kira__tears" d="M84 97C76 112 70 118 72 132C73 140 84 140 85 132C86 120 89 108 90 97ZM156 97C164 112 170 118 168 132C167 140 156 140 155 132C154 120 151 108 150 97Z" fill={SKY} opacity={0.85} />
      </Head>
      <Limb d="M92 166Q84 184 104 178" paw={[109, 176]} />
      <Limb d="M148 166Q156 184 136 178" paw={[131, 176]} />
      {heart(36, 52, 0.8)}{heart(206, 62, 1)}
    </>
  ),
  rocket: () => (
    <>
      {star(30, 40, 11, SUN)}{star(56, 92, 7, SKY)}{star(212, 196, 10, SUN)}{star(180, 224, 6, BERRY)}
      <g transform="rotate(-24 120 130)">
        <g transform="translate(20 -4) scale(.82)">
          <Body feet={false} />
          <Head eyes="open" mouth="grin" />
        </g>
        <path className="eg-kira__flame" d="M44 188L4 176L20 191L-8 198L20 205L4 220L44 208Z" fill={FLAME} />
        <path className="eg-kira__flame" d="M44 192L20 189L28 198L20 207L44 204Z" fill={SUN} />
        <path d="M62 176L36 156L42 188ZM62 220L36 240L42 208Z" fill={CORAL} />
        <path d="M42 176H158C188 176 210 188 220 198C210 208 188 220 158 220H42Q34 198 42 176Z" fill={WHITE} stroke={FUR_DARK} strokeWidth={2.5} />
        <path d="M176 178C198 182 212 190 220 198C212 206 198 214 176 218Q184 198 176 178Z" fill={CORAL} />
        <circle cx={76} cy={198} r={10} fill={SKY} stroke={FUR_DARK} strokeWidth={2.5} />
        <Limb d="M100 154Q88 168 98 178" paw={[100, 180]} />
        <Limb d="M138 154Q154 164 150 178" paw={[149, 180]} />
      </g>
    </>
  ),
  'all-fine': () => (
    <>
      <g className="eg-kira__float" fill={SHADE} stroke="#b7c2d6" strokeWidth={2}>
        <path d="M24 150C12 146 14 130 28 132C28 118 48 118 48 131C60 130 60 146 48 149Z" />
        <circle cx={40} cy={108} r={7} /><circle cx={30} cy={92} r={4.5} />
      </g>
      <g transform="translate(4 160)">
        <path d="M28-8V4" stroke={FUR_DARK} strokeWidth={3} /><circle cx={28} cy={-9} r={4} fill={LEAF} />
        <rect x={6} y={4} width={44} height={34} rx={9} fill={BERRY} stroke={FUR_DARK} strokeWidth={2.5} />
        <path d="M16 20Q20 14 24 20M32 20Q36 14 40 20M20 28Q28 34 36 28" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
        <rect x={12} y={42} width={32} height={22} rx={6} fill={BERRY} stroke={FUR_DARK} strokeWidth={2.5} />
        <g transform="rotate(-24 42 8)"><rect x={32} y={3} width={22} height={9} rx={4} fill="#f7d3a8" /><path d="M40 5v5M46 5v5" stroke="#c99a63" strokeWidth={1.5} /></g>
      </g>
      <g transform="translate(18 6)">
        <Body />
        <Limb d="M92 166Q74 176 64 178" paw={[56, 180]} />
        <Head eyes="happy" mouth="smile">
          <path d="M66 62C70 24 100 12 120 12C140 12 170 24 174 62Q184 66 182 74Q120 50 58 74Q56 66 66 62Z" fill={CORAL} stroke={FUR_DARK} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M120 22L134 28C134 42 128 48 120 52C112 48 106 42 106 28Z" fill={SUN} stroke={FUR_DARK} strokeWidth={2} />
        </Head>
        <path d="M172 158Q196 150 204 170" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        <path d="M158 150H176V160H158ZM152 160H182Q186 160 186 168V212H148V168Q148 160 152 160Z" fill={CORAL} stroke={FUR_DARK} strokeWidth={2.5} strokeLinejoin="round" />
        <rect x={148} y={180} width={38} height={13} fill={WHITE} />
        <Limb d="M146 164Q152 178 160 178" paw={[166, 178]} />
      </g>
    </>
  ),
}

export function MascotArt({ pose, className = '' }: { pose: MascotPose; className?: string }) {
  return (
    <svg className={`eg-kira eg-kira--${pose} ${className}`.trim()} viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      {SCENES[pose]()}
    </svg>
  )
}
