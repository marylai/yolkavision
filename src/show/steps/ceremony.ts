import { totalsOf } from '../scores'
import type { Staged, StepModule } from '../types'

// The ceremony: delegation totals read out from last place to first.

const REVEAL_MS = 4000
const HOLD_MS = 6000

export interface CeremonyState extends Staged {
  stage: 'reveal' | 'hold' | 'end'
  /** Lowest first. */
  rows: { delegationId: string; points: number }[]
  revealed: number
}

export const ceremony: StepModule<CeremonyState> = {
  id: 'ceremony',

  start(ctx) {
    const rows = totalsOf(ctx.players, ctx.delegations)
    if (rows.length === 0) return null
    return { stage: 'reveal', deadline: ctx.now + REVEAL_MS, rows, revealed: 0 }
  },

  screenFor: () => ({ kind: 'wait', text: 'The votes are in. Look at the TV.' }),

  onInput: (s) => s,

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    if (s.stage === 'hold') return { ...s, stage: 'end' }
    const revealed = s.revealed + 1
    if (revealed >= s.rows.length) return { ...s, stage: 'hold', deadline: ctx.now + HOLD_MS, revealed }
    return { ...s, deadline: ctx.now + REVEAL_MS, revealed }
  },

  done: (s) => s.stage === 'end',

  points: () => ({}),

  tv: (s) => ({ kind: 'ceremony', rows: s.rows, revealed: s.revealed }),
}
