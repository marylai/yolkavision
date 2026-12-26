import { COURT } from '../content/court'
import { pick } from '../random'
import { addPoints } from '../scores'
import type { Ctx, PhoneScreen, Pid, Staged, StepModule } from '../types'
import { allIn, connectedPids, LOOK_AT_TV, msLeft, nameOf } from './common'

// Couples Court: one partner answers a question about themselves, the
// other predicts the answer, everyone else bets on whether they match.

const ANSWER_MS = 20000
const REVEAL_MS = 8000

interface Turn {
  subject: Pid
  partner: Pid
  prompt: string
  options: string[]
}

export interface CourtState extends Staged {
  stage: 'answer' | 'reveal' | 'end'
  turns: Turn[]
  index: number
  answers: Record<Pid, string>
  earned: Record<Pid, number>
}

interface Ruling {
  answer: string | null
  prediction: string | null
  match: boolean
  points: Record<Pid, number>
  drinks: Pid[]
}

function rule(turn: Turn, answers: Record<Pid, string>, ctx: Ctx): Ruling {
  const answer = answers[turn.subject] ?? null
  const prediction = answers[turn.partner] ?? null
  // A silent subject or a silent partner is a mismatch.
  const match = answer !== null && answer === prediction
  const points: Record<Pid, number> = {}
  const drinks: Pid[] = []
  if (match) {
    addPoints(points, turn.subject, 2)
    addPoints(points, turn.partner, 2)
  } else {
    drinks.push(turn.subject, turn.partner)
  }
  for (const p of ctx.players) {
    if (p.pid === turn.subject || p.pid === turn.partner) continue
    const bet = answers[p.pid]
    if (!bet) continue
    if ((bet === 'match') === match) addPoints(points, p.pid, 1)
    else drinks.push(p.pid)
  }
  return { answer, prediction, match, points, drinks }
}

const labelOf = (turn: Turn, id: string | null) => (id === null ? null : (turn.options[Number(id.slice(1))] ?? null))

export const court: StepModule<CourtState> = {
  id: 'court',

  start(ctx) {
    const couples = ctx.delegations
      .map((d) => ctx.players.filter((p) => p.delegationId === d.id).map((p) => p.pid))
      .filter((members) => members.length === 2)
    if (couples.length === 0) return null
    const questions = pick(COURT, couples.length * 2, ctx.rng)
    const turns: Turn[] = []
    // Every couple once, then every couple again with the roles swapped.
    for (const swap of [0, 1]) {
      couples.forEach(([first, second], i) => {
        const q = questions[(swap * couples.length + i) % questions.length]
        const subject = swap ? second : first
        turns.push({
          subject,
          partner: swap ? first : second,
          prompt: q.prompt.replaceAll('{name}', nameOf(ctx, subject)),
          options: [...q.options],
        })
      })
    }
    return { stage: 'answer', deadline: ctx.now + ANSWER_MS, turns, index: 0, answers: {}, earned: {} }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (s.stage !== 'answer') return LOOK_AT_TV
    const turn = s.turns[s.index]
    const base = { kind: 'choice' as const, id: `court:${s.index}`, msLeft: msLeft(s, ctx), picked: s.answers[pid] ?? null }
    const options = turn.options.map((label, i) => ({ id: `o${i}`, label }))
    if (pid === turn.subject) return { ...base, prompt: `About you. ${turn.prompt}`, options }
    if (pid === turn.partner) return { ...base, prompt: `Predict the answer. ${turn.prompt}`, options }
    return {
      ...base,
      prompt: `Will ${nameOf(ctx, turn.partner)} predict what ${nameOf(ctx, turn.subject)} answers?`,
      options: [
        { id: 'match', label: 'They match' },
        { id: 'nomatch', label: 'No match' },
      ],
    }
  },

  onInput(s, pid, input, ctx) {
    if (s.stage !== 'answer' || input.kind !== 'choice' || input.id !== `court:${s.index}`) return s
    if (pid in s.answers) return s
    const turn = s.turns[s.index]
    const inCouple = pid === turn.subject || pid === turn.partner
    const valid = inCouple
      ? /^o\d$/.test(input.option) && Number(input.option.slice(1)) < turn.options.length
      : input.option === 'match' || input.option === 'nomatch'
    if (!valid) return s
    const answers = { ...s.answers, [pid]: input.option }
    return { ...s, answers, deadline: allIn(connectedPids(ctx), answers) ? ctx.now : s.deadline }
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    if (s.stage === 'answer') {
      const earned = { ...s.earned }
      for (const [pid, n] of Object.entries(rule(s.turns[s.index], s.answers, ctx).points)) addPoints(earned, pid, n)
      return { ...s, stage: 'reveal', deadline: ctx.now + REVEAL_MS, earned }
    }
    if (s.index + 1 >= s.turns.length) return { ...s, stage: 'end' }
    return { ...s, stage: 'answer', deadline: ctx.now + ANSWER_MS, index: s.index + 1, answers: {} }
  },

  done: (s) => s.stage === 'end',

  points: (s) => s.earned,

  tv(s, ctx) {
    const turn = s.turns[s.index]
    const ruling = s.stage === 'answer' ? null : rule(turn, s.answers, ctx)
    return {
      kind: 'court',
      subject: turn.subject,
      partner: turn.partner,
      prompt: turn.prompt,
      options: turn.options.map((label, i) => ({ id: `o${i}`, label })),
      msLeft: msLeft(s, ctx),
      answered: Object.keys(s.answers),
      ...(ruling
        ? {
            reveal: {
              answer: labelOf(turn, ruling.answer),
              prediction: labelOf(turn, ruling.prediction),
              match: ruling.match,
              drinks: ruling.drinks,
            },
          }
        : {}),
    }
  },
}
