import type { PhoneScreen, Pid, Staged, StepModule } from '../types'
import { connectedPids, LOOK_AT_TV, msLeft } from './common'

// Snowstorm!: a surprise between rounds. A race to tap the button full.
// The slowest drinks. The phone counts the taps and reports once it is full.

const GO_MS = 10000
const VERDICT_MS = 5000
/** The players are never told the number. */
export const TAPS = 12

export interface SnowState extends Staged {
  stage: 'go' | 'verdict' | 'end'
  /** Start time: makes the input id unique, since the script has three snowstorms. */
  t0: number
  eligible: Pid[]
  /** Players who filled the button, in order. */
  safe: Pid[]
  drinks: Pid[]
}

export const snowstorm: StepModule<SnowState> = {
  id: 'snowstorm',

  start(ctx) {
    const eligible = connectedPids(ctx)
    if (eligible.length < 2) return null
    return { stage: 'go', deadline: ctx.now + GO_MS, t0: ctx.now, eligible, safe: [], drinks: [] }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (s.stage !== 'go' || !s.eligible.includes(pid)) return LOOK_AT_TV
    if (s.safe.includes(pid)) return { kind: 'wait', text: 'Safe!' }
    return { kind: 'tap', id: `snow:${s.t0}`, text: 'Tap until it is full!', taps: TAPS, msLeft: msLeft(s, ctx) }
  },

  onInput(s, pid, input, ctx) {
    if (s.stage !== 'go' || input.kind !== 'choice' || input.id !== `snow:${s.t0}` || input.option !== 'full') return s
    if (!s.eligible.includes(pid) || s.safe.includes(pid)) return s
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
