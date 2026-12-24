/**
 * The admin's progress bar and ring: thick, in Leaf, with Sun sparkles once they reach 100%. Styles are in
 * bold-chrome.css. Plain components without hooks, so server and client screens can both use them.
 */

type MeterProps = {
  value: number
  max?: number
  /** What is measured, read out by screen readers. */
  label: string
}

/** Whole percent from 0 to 100. Only a finished meter reads 100, so 199 of 200 shows 99. */
export function meterPercent(value: number, max = 100): number {
  if (!(max > 0) || !Number.isFinite(value) || value <= 0) return 0
  if (value >= max) return 100
  return Math.min(99, Math.round((value / max) * 100))
}

const STAR = 'M6 0c.5 3.4 2.6 5.5 6 6-3.4.5-5.5 2.6-6 6-.5-3.4-2.6-5.5-6-6 3.4-.5 5.5-2.6 6-6Z'

/** Three small Sun stars. Decorative: the number says it is finished. */
export function Sparkles() {
  return (
    <span aria-hidden="true" className="ac-sparkles">
      {[0, 1, 2].map((n) => (
        <svg className="ac-sparkles__star" key={n} viewBox="0 0 12 12">
          <path d={STAR} />
        </svg>
      ))}
    </span>
  )
}

export function ProgressBar({ value, max = 100, label }: MeterProps) {
  const percent = meterPercent(value, max)
  return (
    <div aria-label={label} aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} className="ac-meter" role="progressbar">
      <div className="ac-meter__track">
        <div className="ac-meter__fill" style={{ width: `${percent}%` }} />
      </div>
      {percent === 100 ? <Sparkles /> : null}
    </div>
  )
}

const RADIUS = 31
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** `text` replaces the percentage inside the ring, for example `1/3`. */
export function ProgressRing({ value, max = 100, label, text }: MeterProps & { text?: string }) {
  const percent = meterPercent(value, max)
  return (
    <div className="ac-ring">
      <svg aria-label={`${label}: ${text ?? `${percent}%`}`} className="ac-ring__svg" role="img" viewBox="0 0 72 72">
        <circle className="ac-ring__track" cx="36" cy="36" r={RADIUS} />
        {percent > 0 ? <circle className="ac-ring__value" cx="36" cy="36" r={RADIUS} strokeDasharray={`${(percent / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`} /> : null}
        <text className="ac-ring__text" x="36" y="37">{text ?? percent}</text>
      </svg>
      {percent === 100 ? <Sparkles /> : null}
    </div>
  )
}
