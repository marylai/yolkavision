import { DRAWINGS } from '../content/memory'
import { addPoints } from '../scores'
import type { Ctx, Option, PhoneScreen, Pid, Staged, StepModule } from '../types'
import { allIn, connectedPids, LOOK_AT_TV, msLeft } from './common'

// Draw by Memory, the finale: everyone folds an A4 sheet into eight squares
// and draws eight characters on paper. Then the sheets go up, and the table
// votes for the best drawing of each. A dry round: one point per vote.

const READY_MS = 60000
const DRAW_MS = 45000
const VOTE_MS = 20000
const REVEAL_MS = 5000

export interface MemoryState extends Staged {
  stage: 'ready' | 'draw' | 'vote' | 'reveal' | 'end'
  index: number
  /** Players who tapped the button of this stage. */
  tapped: Record<Pid, true>
  /** voter → artist */
  votes: Record<Pid, Pid>
  earned: Record<Pid, number>
}

const inputId = (s: MemoryState) => `memory:${s.stage}:${s.index}`

/** Everyone but the voter. The drawings are on paper, so a lost phone does not matter. */
function ballot(ctx: Ctx, voter: Pid): Option[] {
  return ctx.players.filter((p) => p.pid !== voter).map((p) => ({ id: p.pid, label: p.name, pid: p.pid }))
}

const held = (s: MemoryState) => `Hold up your ${DRAWINGS[s.index].held}!`

export const memory: StepModule<MemoryState> = {
  id: 'memory',

  start(ctx) {
    if (ctx.players.length < 2) return null
    return { stage: 'ready', deadline: ctx.now + READY_MS, index: 0, tapped: {}, votes: {}, earned: {} }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    const base = { kind: 'choice', id: inputId(s), msLeft: msLeft(s, ctx) } as const
    const picked = s.tapped[pid] ? 'done' : null
    if (s.stage === 'ready') {
      return { ...base, prompt: 'Fold your A4 sheet into eight squares.', note: 'Put your name on it.', options: [{ id: 'done', label: 'Ready' }], picked }
    }
    if (s.stage === 'draw') {
      return { ...base, prompt: `Draw ${DRAWINGS[s.index].draw}`, note: `Square ${s.index + 1}. No peeking online.`, options: [{ id: 'done', label: 'Done' }], picked }
    }
    if (s.stage === 'vote') {
      return { ...base, prompt: `Whose ${DRAWINGS[s.index].held} is the best?`, options: ballot(ctx, pid), picked: s.votes[pid] ?? null }
    }
    return LOOK_AT_TV
  },

  onInput(s, pid, input, ctx) {
    if (input.kind !== 'choice' || input.id !== inputId(s)) return s
    if (s.stage === 'ready' || s.stage === 'draw') {
      if (input.option !== 'done' || s.tapped[pid]) return s
      const tapped = { ...s.tapped, [pid]: true as const }
      return { ...s, tapped, deadline: allIn(connectedPids(ctx), tapped) ? ctx.now : s.deadline }
    }
    if (s.stage === 'vote') {
      if (pid in s.votes || !ballot(ctx, pid).some((o) => o.id === input.option)) return s
      const votes = { ...s.votes, [pid]: input.option }
      return { ...s, votes, deadline: allIn(connectedPids(ctx), votes) ? ctx.now : s.deadline }
    }
    return s
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    const last = s.index + 1 >= DRAWINGS.length
    switch (s.stage) {
      case 'ready':
        return { ...s, stage: 'draw', deadline: ctx.now + DRAW_MS, tapped: {} }
      case 'draw':
        return last
          ? { ...s, stage: 'vote', deadline: ctx.now + VOTE_MS, index: 0, tapped: {} }
          : { ...s, deadline: ctx.now + DRAW_MS, index: s.index + 1, tapped: {} }
      case 'vote': {
        const earned = { ...s.earned }
        for (const artist of Object.values(s.votes)) addPoints(earned, artist, 1)
        return { ...s, stage: 'reveal', deadline: ctx.now + REVEAL_MS, earned }
      }
      default:
        return last ? { ...s, stage: 'end' } : { ...s, stage: 'vote', deadline: ctx.now + VOTE_MS, index: s.index + 1, votes: {} }
    }
  },

  done: (s) => s.stage === 'end',

  points: (s) => s.earned,

  tv(s, ctx) {
    if (s.stage === 'ready') {
      return {
        kind: 'collect',
        title: 'Draw by Memory',
        prompt: 'Take an A4 sheet and a pen. Fold the sheet into eight squares.',
        msLeft: msLeft(s, ctx),
        done: Object.keys(s.tapped),
      }
    }
    const of = `${s.index + 1} of ${DRAWINGS.length}`
    if (s.stage === 'draw') {
      return {
        kind: 'collect',
        title: `Draw by Memory · square ${of}`,
        prompt: `Draw ${DRAWINGS[s.index].draw}`,
        msLeft: msLeft(s, ctx),
        done: Object.keys(s.tapped),
      }
    }
    const count = (pid: Pid) => Object.values(s.votes).filter((v) => v === pid).length
    const best = Math.max(...ctx.players.map((p) => count(p.pid)))
    const revealed = s.stage !== 'vote'
    return {
      kind: 'question',
      title: `Draw by Memory · vote ${of}`,
      prompt: held(s),
      options: ctx.players.map((p) => ({
        id: p.pid,
        label: p.name,
        ...(revealed ? { count: count(p.pid), correct: best > 0 && count(p.pid) === best } : {}),
      })),
      msLeft: msLeft(s, ctx),
      answered: Object.keys(s.votes),
      ...(revealed ? { reveal: { drinks: [] } } : { hint: 'Vote for the best one on your phone. Not your own.' }),
    }
  },
}
