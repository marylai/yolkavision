import { describe, expect, it } from 'vitest'
import { renderStrokes, type Stroke } from './draw'
import { platformOf } from './sensors'

describe('platformOf', () => {
  it('reads iPhone, iPad, Android and desktop user agents', () => {
    expect(platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1')).toBe('ios')
    expect(platformOf('Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) Safari/604.1')).toBe('ios')
    expect(platformOf('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0 Mobile Safari/537.36')).toBe('android')
    expect(platformOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36')).toBe('other')
  })
})

function fakePen() {
  const calls: unknown[][] = []
  const record =
    (name: string) =>
    (...args: unknown[]) =>
      void calls.push([name, ...args])
  return {
    calls,
    pen: {
      beginPath: record('beginPath'),
      moveTo: record('moveTo'),
      lineTo: record('lineTo'),
      stroke: record('stroke'),
      arc: record('arc'),
      fill: record('fill'),
      fillRect: record('fillRect'),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      lineCap: 'butt' as CanvasLineCap,
      lineJoin: 'miter' as CanvasLineJoin,
    },
  }
}

describe('renderStrokes', () => {
  it('paints a white background and scales coordinates to the canvas size', () => {
    const { calls, pen } = fakePen()
    const line: Stroke = { color: '#111111', width: 0.01, points: [[0, 0], [0.5, 0.25], [1, 1]] }
    renderStrokes(pen, [line], 400)
    expect(calls[0]).toEqual(['fillRect', 0, 0, 400, 400])
    expect(calls).toContainEqual(['moveTo', 0, 0])
    expect(calls).toContainEqual(['lineTo', 200, 100])
    expect(calls).toContainEqual(['lineTo', 400, 400])
    expect(pen.lineWidth).toBe(4)
    expect(pen.lineCap).toBe('round')
  })

  it('draws a dot for a one-point stroke and skips an empty one', () => {
    const { calls, pen } = fakePen()
    renderStrokes(pen, [{ color: '#d6455a', width: 0.05, points: [[0.5, 0.5]] }, { color: '#111111', width: 0.01, points: [] }], 200)
    expect(calls).toContainEqual(['arc', 100, 100, 5, 0, Math.PI * 2])
    expect(calls.filter((c) => c[0] === 'stroke')).toHaveLength(0)
  })
})
