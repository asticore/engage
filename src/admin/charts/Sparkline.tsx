import React from 'react'

const WIDTH = 100
const HEIGHT = 28
const PAD = 3

/** The points of a sparkline, left to right, with zero always on the baseline. */
export function sparklinePoints(values: number[]): string {
  const max = Math.max(1, ...values)
  const step = values.length > 1 ? (WIDTH - PAD * 2) / (values.length - 1) : 0
  return values.map((value, i) => `${(PAD + i * step).toFixed(1)},${(HEIGHT - PAD - (value / max) * (HEIGHT - PAD * 2)).toFixed(1)}`).join(' ')
}

/** A tiny line with no axis. Decorative: always put the figures in text beside it. Colour comes from `color`. */
export const Sparkline: React.FC<{ values: number[]; className?: string }> = ({ values, className }) => (
  <svg aria-hidden="true" className={className} preserveAspectRatio="none" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
    <polyline fill="none" points={sparklinePoints(values)} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
  </svg>
)
