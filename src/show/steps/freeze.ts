import { TUNING } from '../motion'
import { addPoints } from '../scores'
import type { Ctx, PhoneScreen, Pid, Staged, StepModule } from '../types'
import { LOOK_AT_TV, msLeft } from './common'

// Freeze, Comrade!: dance while the music plays, stand still when it
// stops. Phones report how much they move.

const FREEZES = 5
const GRACE_MS = 700
const MEASURE_MS = 3000
const VERDICT_MS = 5000
const danceMs = (ctx: Ctx) => 8000 + ctx.rng() * 12000

export const NO_MOTION = { kind: 'wait', text: 'This round needs motion sensors. Watch and laugh.' } as const

interface Verdict {
  moved: Pid[]
  lazy: Pid[]
  still: Pid[]
}

export interface FreezeState extends Staged {
  stage: 'dance' | 'grace' | 'measure' | 'verdict' | 'end'
  round: number
  eligible: Pid[]
  danceSum: Record<Pid, number>
  danceCount: Record<Pid, number>
  movePeak: Record<Pid, number>
  verdict: Verdict | null
  earned: Record<Pid, number>
}

function judge(s: FreezeState): Verdict {
  const verdict: Verdict = { moved: [], lazy: [], still: [] }
  for (const pid of s.eligible) {
    const danced = s.danceCount[pid] ?? 0
    // A phone that sent nothing all round has dropped out: no verdict for it.
    if (danced === 0 && !(pid in s.movePeak)) continue
    if (danced === 0 || s.danceSum[pid] / danced < TUNING.danceMin) verdict.lazy.push(pid)
    if ((s.movePeak[pid] ?? 0) > TUNING.moveLimit) verdict.moved.push(pid)
    else verdict.still.push(pid)
  }
  return verdict
}

export const freeze: StepModule<FreezeState> = {
  id: 'freeze',

  start(ctx) {
    const eligible = ctx.players.filter((p) => p.motion && p.connected).map((p) => p.pid)
    if (eligible.length < 2) return null
    return {
      stage: 'dance',
      deadline: ctx.now + danceMs(ctx),
      round: 0,
      eligible,
      danceSum: {},
      danceCount: {},
      movePeak: {},
      verdict: null,
      earned: {},
    }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (!s.eligible.includes(pid)) return NO_MOTION
    if (s.stage === 'dance') {
      return { kind: 'motion', id: `freeze:${s.round}:dance`, mode: 'dance', text: 'DANCE!', msLeft: msLeft(s, ctx) }
    }
    if (s.stage === 'grace' || s.stage === 'measure') {
      return { kind: 'motion', id: `freeze:${s.round}:freeze`, mode: 'freeze', text: 'FREEZE!', msLeft: 0 }
    }
    return LOOK_AT_TV
  },

  onInput(s, pid, input) {
    if (input.kind !== 'motion' || !s.eligible.includes(pid) || !Number.isFinite(input.energy)) return s
    const energy = Math.max(0, input.energy)
    if (s.stage === 'dance' && input.id === `freeze:${s.round}:dance`) {
      return {
        ...s,
        danceSum: { ...s.danceSum, [pid]: (s.danceSum[pid] ?? 0) + energy },
        danceCount: { ...s.danceCount, [pid]: (s.danceCount[pid] ?? 0) + 1 },
      }
    }
    // Samples during the grace period are dropped: nobody stops in zero time.
    if (s.stage === 'measure' && input.id === `freeze:${s.round}:freeze`) {
      return { ...s, movePeak: { ...s.movePeak, [pid]: Math.max(s.movePeak[pid] ?? 0, energy) } }
    }
    return s
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    switch (s.stage) {
      case 'dance':
        return { ...s, stage: 'grace', deadline: ctx.now + GRACE_MS }
      case 'grace':
        return { ...s, stage: 'measure', deadline: ctx.now + MEASURE_MS }
      case 'measure': {
        const verdict = judge(s)
        const earned = { ...s.earned }
        for (const pid of verdict.still) addPoints(earned, pid, 1)
        return { ...s, stage: 'verdict', deadline: ctx.now + VERDICT_MS, verdict, earned }
      }
      default:
        if (s.round + 1 >= FREEZES) return { ...s, stage: 'end' }
        return {
          ...s,
          stage: 'dance',
          deadline: ctx.now + danceMs(ctx),
          round: s.round + 1,
          danceSum: {},
          danceCount: {},
          movePeak: {},
          verdict: null,
        }
    }
  },

  done: (s) => s.stage === 'end',

  points: (s) => s.earned,

  tv(s) {
    const verdict = s.stage === 'verdict' || s.stage === 'end' ? s.verdict : null
    return {
      kind: 'freeze',
      stage: s.stage === 'dance' ? 'dance' : verdict ? 'verdict' : 'freeze',
      round: s.round + 1,
      of: FREEZES,
      moved: verdict?.moved ?? [],
      lazy: verdict?.lazy ?? [],
      still: verdict?.still ?? [],
    }
  },
}
