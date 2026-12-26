// Finger drawing. Strokes are kept as data (coordinates from 0 to 1), so
// the same drawing renders at any size and undo is a pop.

export interface Stroke {
  color: string
  /** Line width as a fraction of the canvas side. */
  width: number
  points: [number, number][]
}

export const COLORS = ['#111111', '#d6455a', '#2f6fd6', '#2fa66a', '#f0a030', '#8a4fd6']
export const WIDTHS = [0.012, 0.035]

type Pen = Pick<
  CanvasRenderingContext2D,
  'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'arc' | 'fill' | 'fillRect' | 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineCap' | 'lineJoin'
>

export function renderStrokes(ctx: Pen, strokes: Stroke[], size: number): void {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue
    const width = stroke.width * size
    const [x0, y0] = stroke.points[0]
    ctx.beginPath()
    if (stroke.points.length === 1) {
      // A tap leaves a dot.
      ctx.fillStyle = stroke.color
      ctx.arc(x0 * size, y0 * size, width / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = width
    ctx.moveTo(x0 * size, y0 * size)
    for (const [x, y] of stroke.points.slice(1)) ctx.lineTo(x * size, y * size)
    ctx.stroke()
  }
}

/** The drawing as a PNG, `size` pixels square. */
export function exportStrokes(strokes: Stroke[], size: number): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  renderStrokes(canvas.getContext('2d')!, strokes, size)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('could not encode'))), 'image/png'))
}
