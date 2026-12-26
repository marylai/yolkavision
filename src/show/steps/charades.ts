import { ACTIVITIES } from '../content/charades'
import { pick, shuffle } from '../random'
import { addPoints } from '../scores'
import type { Ctx, PhoneScreen, Pid, Staged, StepModule } from '../types'
import { msLeft, nameOf } from './common'

// Reverse Charades: the one who acts does not know the activity. The
// explainer gives body instructions, the guesser follows them and guesses.
// The explainer's phone is the judge.

const ROUNDS = 3
const READY_MS = 8000
const ACT_MS = 30000
const AUDIENCE_MS = 10000
/** Extra time for the explainer to tap the result. After it, nobody scores. */
const JUDGE_MS = 12000
const REVEAL_MS = 6000

export type CharadesResult = 'guesser' | 'audience' | 'nobody'

interface Turn {
  round: number
  explainer: Pid
  guesser: Pid
  activity: string
}

export interface CharadesState extends Staged {
  stage: 'ready' | 'act' | 'audience' | 'judge' | 'reveal' | 'end'
  turns: Turn[]
  index: number
  result: CharadesResult | null
  earned: Record<Pid, number>
}

const activityOf = (turn: Turn) => ACTIVITIES.find((a) => a.id === turn.activity)!

/** Every round, everyone explains once and guesses once, with a new partner while there are enough players. */
function makeTurns(ctx: Ctx): Turn[] {
  const pids = ctx.players.filter((p) => p.connected).map((p) => p.pid)
  // Everyone sits in a shuffled ring and explains to the player `step` seats on.
  const ring = shuffle(pids, ctx.rng)
  const steps = shuffle(ring.slice(1).map((_, i) => i + 1), ctx.rng)
  const activities = pick(ACTIVITIES, ACTIVITIES.length, ctx.rng)
  const turns: Turn[] = []
  for (let r = 0; r < ROUNDS; r++) {
    const step = steps[r % steps.length]
    for (const seat of shuffle(ring.map((_, i) => i), ctx.rng)) {
      turns.push({
        round: r + 1,
        explainer: ring[seat],
        guesser: ring[(seat + step) % ring.length],
        activity: activities[turns.length % activities.length].id,
      })
    }
  }
  return turns
}

/** Moves to the first turn from `index` whose two players are both here. */
function toTurn(s: CharadesState, index: number, ctx: Ctx): CharadesState {
  const here = new Set(ctx.players.filter((p) => p.connected).map((p) => p.pid))
  let i = index
  while (i < s.turns.length && !(here.has(s.turns[i].explainer) && here.has(s.turns[i].guesser))) i++
  // The last played turn stays on screen when none is left.
  if (i >= s.turns.length) return { ...s, stage: 'end' }
  return { ...s, stage: 'ready', deadline: ctx.now + READY_MS, index: i, result: null }
}

function reveal(s: CharadesState, result: CharadesResult, ctx: Ctx): CharadesState {
  const { explainer, guesser } = s.turns[s.index]
  const earned = { ...s.earned }
  if (result !== 'nobody') addPoints(earned, explainer, 1)
  if (result === 'guesser') addPoints(earned, guesser, 1)
  return { ...s, stage: 'reveal', deadline: ctx.now + REVEAL_MS, result, earned }
}

export const charades: StepModule<CharadesState> = {
  id: 'charades',

  start(ctx) {
    if (ctx.players.filter((p) => p.connected).length < 2) return null
    return { stage: 'ready', deadline: ctx.now + READY_MS, turns: makeTurns(ctx), index: 0, result: null, earned: {} }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    const turn = s.turns[s.index]
    if (s.stage === 'reveal' || s.stage === 'end') return { kind: 'wait', text: 'Look at the TV.' }
    const guesser = nameOf(ctx, turn.guesser)
    if (pid === turn.explainer) {
      const activity = activityOf(turn)
      const guessed = { id: 'guesser', label: `${guesser} got it` }
      return {
        kind: 'choice',
        id: `charades:${s.index}:${s.stage === 'judge' ? 'audience' : s.stage}`,
        prompt: activity.name,
        note:
          s.stage === 'ready'
            ? `Get ${guesser} to act this out. Say only what the body should do, never the activity.`
            : `Close enough counts. Also right: ${activity.accept.join('; ')}.`,
        options:
          s.stage === 'ready'
            ? []
            : s.stage === 'act'
              ? [guessed]
              : [{ id: 'audience', label: 'The audience got it' }, { id: 'nobody', label: 'Nobody got it' }, { ...guessed, label: `${guesser} got it in time` }],
        msLeft: msLeft(s, ctx),
        picked: null,
      }
    }
    if (pid === turn.guesser) {
      if (s.stage === 'ready') return { kind: 'wait', text: `Stand up! ${nameOf(ctx, turn.explainer)} will tell you how to move.` }
      if (s.stage === 'act') return { kind: 'wait', text: 'Do what you are told and guess out loud what you are doing.' }
      return { kind: 'wait', text: 'Time is up. The audience guesses.' }
    }
    if (s.stage === 'ready' || s.stage === 'act') return { kind: 'wait', text: `Watch ${guesser}. Keep your guess to yourself until the time is up.` }
    return { kind: 'wait', text: 'What was it? Shout!' }
  },

  onInput(s, pid, input, ctx) {
    if (input.kind !== 'choice' || pid !== s.turns[s.index].explainer) return s
    // A tap may arrive just after the stage has changed, so only the turn has to match.
    if (!input.id.startsWith(`charades:${s.index}:`)) return s
    const late = s.stage === 'audience' || s.stage === 'judge'
    if (input.option === 'guesser' && (s.stage === 'act' || late)) return reveal(s, 'guesser', ctx)
    if ((input.option === 'audience' || input.option === 'nobody') && late) return reveal(s, input.option, ctx)
    return s
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    switch (s.stage) {
      case 'ready':
        return { ...s, stage: 'act', deadline: ctx.now + ACT_MS }
      case 'act':
        return { ...s, stage: 'audience', deadline: ctx.now + AUDIENCE_MS }
      case 'audience':
        return { ...s, stage: 'judge', deadline: ctx.now + JUDGE_MS }
      case 'judge':
        return reveal(s, 'nobody', ctx)
      default:
        return toTurn(s, s.index + 1, ctx)
    }
  },

  done: (s) => s.stage === 'end',

  points: (s) => s.earned,

  tv(s, ctx) {
    const turn = s.turns[s.index]
    return {
      kind: 'charades',
      stage: s.stage === 'end' ? 'reveal' : s.stage,
      round: turn.round,
      of: ROUNDS,
      explainer: turn.explainer,
      guesser: turn.guesser,
      msLeft: msLeft(s, ctx),
      ...(s.result ? { reveal: { activity: activityOf(turn).name, result: s.result } } : {}),
    }
  },
}
