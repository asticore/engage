/** The shareable level-up picture, drawn in the browser (our own art, nothing loaded from anywhere). */

const SIZE = 1080

function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    const r = i % 2 === 0 ? radius : radius * 0.45
    ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle))
  }
  ctx.closePath()
  ctx.fill()
}

/** Draws the card and saves it as a PNG. `text` is the whole sentence, `name` names the file. */
export function downloadLevelCard(level: number, text: string, name: string): void {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#14213d'
  ctx.fillRect(0, 0, SIZE, SIZE)
  // One star in the middle for each level around it.
  ctx.fillStyle = '#ffc43d'
  star(ctx, SIZE / 2, 390, 200)
  for (let i = 0; i < level; i++) star(ctx, SIZE / 2 + (i - (level - 1) / 2) * 90, 690, 32)

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.direction = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'
  ctx.font = '700 64px system-ui, sans-serif'
  const lines: string[] = ['']
  for (const word of text.split(' ')) {
    const longer = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word
    if (ctx.measureText(longer).width > SIZE - 160 && lines[lines.length - 1]) lines.push(word)
    else lines[lines.length - 1] = longer
  }
  lines.forEach((line, i) => ctx.fillText(line, SIZE / 2, 830 + i * 80, SIZE - 100))

  canvas.toBlob((blob) => {
    if (!blob) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `engage-${name.replace(/\s+/g, '-').toLowerCase()}.png`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }, 'image/png')
}
