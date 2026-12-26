import { TUNING } from '../motion'
import { addPoints } from '../scores'
import type { PhoneScreen, Pid, Staged, StepModule } from '../types'
import { LOOK_AT_TV, msLeft } from './common'
import { NO_MOTION } from './freeze'

// Champagne Shake: delegations shake their phones to build pressure in
// their bottle. First cork out wins. A dry round.

const SHAKE_MS = 30000
const RESULT_MS = 6000
const PLACE_POINTS = [3, 2, 1]

export interface ShakeState extends Staged {
  stage: 'shake' | 'result' | 'end'
  /** delegation → its members whose phones have motion */
  shakers: Record<string, Pid[]>
  pressure: Record<string, number>
  /** Delegations in the order their corks came out. */
  popped: string[]
  /** Final order, best first. Empty until the result. */
  ranking: string[]
}

export const shake: StepModule<ShakeState> = {
  id: 'shake',

  start(ctx) {
    const shakers: Record<string, Pid[]> = {}
    for (const p of ctx.players) {
      if (p.motion && p.connected && p.delegationId) (shakers[p.delegationId] ??= []).push(p.pid)
    }
    // One bottle is not a race.
    if (Object.keys(shakers).length < 2) return null
    const pressure = Object.fromEntries(Object.keys(shakers).map((id) => [id, 0]))
    return { stage: 'shake', deadline: ctx.now + SHAKE_MS, shakers, pressure, popped: [], ranking: [] }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (s.stage !== 'shake') return LOOK_AT_TV
    if (!Object.values(s.shakers).some((members) => members.includes(pid))) return NO_MOTION
    return { kind: 'motion', id: 'shake', mode: 'shake', text: 'SHAKE!', msLeft: msLeft(s, ctx) }
  },

  onInput(s, pid, input, ctx) {
    if (s.stage !== 'shake' || input.kind !== 'motion' || input.id !== 'shake' || !Number.isFinite(input.energy)) return s
    const team = Object.keys(s.shakers).find((id) => s.shakers[id].includes(pid))
    if (!team || s.popped.includes(team)) return s
    // Averaged over the team, so a couple and a single player race fairly.
    const value = s.pressure[team] + Math.max(0, input.energy) / s.shakers[team].length
    const pressure = { ...s.pressure, [team]: value }
    if (value < TUNING.popPressure) return { ...s, pressure }
    const popped = [...s.popped, team]
    const allOut = popped.length === Object.keys(s.shakers).length
    return { ...s, pressure, popped, deadline: allOut ? ctx.now : s.deadline }
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    if (s.stage === 'shake') {
      const rest = Object.keys(s.shakers)
        .filter((id) => !s.popped.includes(id))
        .sort((a, b) => s.pressure[b] - s.pressure[a] || a.localeCompare(b))
      return { ...s, stage: 'result', deadline: ctx.now + RESULT_MS, ranking: [...s.popped, ...rest] }
    }
    return { ...s, stage: 'end' }
  },

  done: (s) => s.stage === 'end',

  points(s, ctx) {
    const points: Record<Pid, number> = {}
    s.ranking.forEach((team, place) => {
      const n = PLACE_POINTS[place] ?? 0
      // Every member of the delegation scores, with or without sensors.
      if (n > 0) for (const p of ctx.players) if (p.delegationId === team) addPoints(points, p.pid, n)
    })
    return points
  },

  tv(s, ctx) {
    return {
      kind: 'shake',
      bottles: Object.keys(s.shakers).map((delegationId) => ({
        delegationId,
        pressure: Math.min(1, s.pressure[delegationId] / TUNING.popPressure),
        popOrder: s.popped.includes(delegationId) ? s.popped.indexOf(delegationId) + 1 : null,
      })),
      msLeft: msLeft(s, ctx),
      final: s.stage !== 'shake',
    }
  },
}
