import { TUNING } from '../motion'
import type { PhoneScreen, Pid, Staged, StepModule } from '../types'
import { msLeft } from './common'
import { NO_MOTION } from './freeze'

// Snowstorm!: a surprise between rounds. Phone flat on your own head,
// screen down. The last one to manage it drinks.

const GO_MS = 10000
const VERDICT_MS = 5000

export interface SnowState extends Staged {
  stage: 'go' | 'verdict' | 'end'
  /** Start time: makes the input id unique, since the script has three snowstorms. */
  t0: number
  eligible: Pid[]
  /** When each phone last turned face down and stayed there. */
  holdSince: Record<Pid, number>
  /** Players who made it, in order. */
  safe: Pid[]
  drinks: Pid[]
}

export const snowstorm: StepModule<SnowState> = {
  id: 'snowstorm',

  start(ctx) {
    const eligible = ctx.players.filter((p) => p.motion && p.connected).map((p) => p.pid)
    if (eligible.length < 2) return null
    return { stage: 'go', deadline: ctx.now + GO_MS, t0: ctx.now, eligible, holdSince: {}, safe: [], drinks: [] }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (!s.eligible.includes(pid)) return NO_MOTION
    if (s.stage !== 'go') return { kind: 'wait', text: 'Look at the TV.' }
    if (s.safe.includes(pid)) return { kind: 'wait', text: 'Safe!' }
    return {
      kind: 'motion',
      id: `snow:${s.t0}`,
      mode: 'head',
      text: 'SNOWSTORM! Phone on your head, screen down!',
      msLeft: msLeft(s, ctx),
    }
  },

  onInput(s, pid, input, ctx) {
    if (s.stage !== 'go' || input.kind !== 'motion' || input.id !== `snow:${s.t0}`) return s
    if (!s.eligible.includes(pid) || s.safe.includes(pid)) return s
    if (!input.faceDown) {
      if (!(pid in s.holdSince)) return s
      const { [pid]: _dropped, ...holdSince } = s.holdSince
      return { ...s, holdSince }
    }
    if (!(pid in s.holdSince)) return { ...s, holdSince: { ...s.holdSince, [pid]: ctx.now } }
    if (ctx.now - s.holdSince[pid] < TUNING.headHoldMs) return s
    const safe = [...s.safe, pid]
    return { ...s, safe, deadline: safe.length === s.eligible.length ? ctx.now : s.deadline }
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    if (s.stage === 'go') {
      const late = s.eligible.filter((pid) => !s.safe.includes(pid))
      const drinks = late.length > 0 ? late : s.safe.slice(-1)
      return { ...s, stage: 'verdict', deadline: ctx.now + VERDICT_MS, drinks }
    }
    return { ...s, stage: 'end' }
  },

  done: (s) => s.stage === 'end',

  points: () => ({}),

  tv(s, ctx) {
    return { kind: 'snowstorm', done: s.safe, msLeft: msLeft(s, ctx), drinks: s.stage === 'go' ? null : s.drinks }
  },
}
