import type { TvView } from '../types'
import { boom, tada } from '../sound'

// The New Year look of the TV: snow down both sides, a string of lights
// along the top, fireworks for winners. One canvas behind everything, so
// it never covers a question or catches a click.

type Party = 'small' | 'big'

/** How to celebrate what is on screen, or null. Quiz answers are not a win, or it would never stop. */
export function partyOf(view: TvView | { kind: 'lobby' } | { kind: 'done' }): Party | null {
  switch (view.kind) {
    case 'gallery':
      return view.items.some((i) => (i.votes ?? 0) > 0) ? 'small' : null
    case 'shake':
      return view.final ? 'small' : null
    case 'ceremony':
      return view.rows.length > 0 && view.revealed >= view.rows.length ? 'big' : null
    default:
      return null
  }
}

interface Flake {
  /** 0 at the edge of the screen, 1 at the inner end of the strip. */
  x: number
  y: number
  left: boolean
  size: number
  speed: number
  phase: number
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  color: string
}

const FLAKES = 70
const STRIP = 0.13 // of the width, on each side
const COLORS = ['#f0c24b', '#f2f5fb', '#d6455a', '#2fa66a', '#4f9be8']

let ctx: CanvasRenderingContext2D | null = null
let sparks: Spark[] = []
let timers: number[] = []

export function startFestive(): void {
  if (ctx) return
  const canvas = document.createElement('canvas')
  canvas.className = 'festive'
  document.body.prepend(canvas)
  ctx = canvas.getContext('2d')
  if (!ctx) return
  const fit = () => {
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
  }
  fit()
  window.addEventListener('resize', fit)

  const flakes: Flake[] = Array.from({ length: FLAKES }, (_, i) => ({
    x: Math.random() ** 1.5,
    y: Math.random(),
    left: i % 2 === 0,
    size: 0.6 + Math.random() * 1.6,
    speed: 0.025 + Math.random() * 0.035,
    phase: Math.random() * Math.PI * 2,
  }))

  let before = performance.now()
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - before) / 1000)
    before = now
    draw(ctx!, canvas.width, canvas.height, flakes, now / 1000, dt)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function draw(c: CanvasRenderingContext2D, w: number, h: number, flakes: Flake[], t: number, dt: number): void {
  c.clearRect(0, 0, w, h)
  const unit = h / 540

  c.fillStyle = '#fff'
  for (const f of flakes) {
    f.y += f.speed * f.size * dt
    if (f.y > 1.02) {
      f.y = -0.02
      f.x = Math.random() ** 1.5
    }
    const inset = (f.x + Math.sin(t * 0.6 + f.phase) * 0.05) * STRIP * w
    c.globalAlpha = 0.65 * (1 - f.x * 0.8)
    c.beginPath()
    c.arc(f.left ? inset : w - inset, f.y * h, f.size * unit, 0, Math.PI * 2)
    c.fill()
  }

  lights(c, w, unit, t)

  sparks = sparks.filter((s) => s.age < s.life)
  for (const s of sparks) {
    s.age += dt
    s.vx *= 1 - 1.4 * dt
    s.vy = s.vy * (1 - 1.4 * dt) + 60 * unit * dt
    s.x += s.vx * dt
    s.y += s.vy * dt
    c.globalAlpha = Math.max(0, 1 - s.age / s.life) * 0.9
    c.fillStyle = s.color
    c.beginPath()
    c.arc(s.x, s.y, 1.7 * unit, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = 1
}

/** Small bulbs on a wire that sags between hooks. Each fades slowly in its own time. */
function lights(c: CanvasRenderingContext2D, w: number, unit: number, t: number): void {
  const top = 11
  const span = w / 8
  const sag = 11 * unit
  const wireAt = (x: number) => top + sag * 4 * ((x % span) / span) * (1 - (x % span) / span)
  c.globalAlpha = 0.5
  c.strokeStyle = '#2b4170'
  c.lineWidth = unit
  c.beginPath()
  for (let x = 0; x <= w; x += 8) c.lineTo(x, wireAt(x))
  c.stroke()
  for (let i = 0; i < 40; i++) {
    const x = ((i + 0.5) / 40) * w
    c.globalAlpha = 0.45 + 0.35 * Math.sin(t * 0.9 + i * 2.4)
    c.fillStyle = COLORS[i % COLORS.length]
    c.beginPath()
    c.arc(x, wireAt(x) + 2.5 * unit, 2.3 * unit, 0, Math.PI * 2)
    c.fill()
  }
}

function burst(): void {
  if (!ctx) return
  const { width: w, height: h } = ctx.canvas
  // Left or right of the middle, in the upper half: the names stay readable.
  const side = Math.random() < 0.5 ? 0.08 + Math.random() * 0.2 : 0.72 + Math.random() * 0.2
  const y = (0.18 + Math.random() * 0.22) * h
  const color = COLORS[Math.floor(Math.random() * COLORS.length)]
  for (let i = 0; i < 60; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (0.25 + Math.random() * 0.75) * h * 0.32
    sparks.push({
      x: side * w,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: 1.2 + Math.random() * 0.8,
      color: Math.random() < 0.2 ? '#f2f5fb' : color,
    })
  }
  boom()
}

/** Ta-daa and fireworks: 3 for the winner of a game, 12 for the winner of the night. */
export function celebrate(party: Party): void {
  for (const timer of timers) clearTimeout(timer)
  timers = []
  tada(party === 'big')
  const count = party === 'big' ? 12 : 3
  for (let i = 0; i < count; i++) timers.push(window.setTimeout(burst, 350 + i * 600))
}
