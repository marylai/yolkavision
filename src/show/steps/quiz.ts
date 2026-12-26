import { addPoints } from '../scores'
import type { Ctx, PhoneScreen, Pid, Player, Staged, StepId, StepModule } from '../types'
import { allIn, connectedPids, LOOK_AT_TV, msLeft } from './common'

// A run of questions that everyone answers at once: show the question,
// collect one tap per player, reveal, next. All quiz rounds are this,
// with different judging.

export interface QuizRound {
  prompt: string
  options: { id: string; label: string }[]
  correct?: string
  note?: string
  /** A furniture item whose photo the TV shows. */
  picture?: string
  /** An item whose picture the TV shows only with the answer. */
  revealPicture?: string
}

export interface Verdict {
  points: Record<Pid, number>
  drinks: Pid[]
}

export interface QuizState extends Staged {
  stage: 'answer' | 'reveal' | 'end'
  rounds: QuizRound[]
  index: number
  answers: Record<Pid, string>
  earned: Record<Pid, number>
}

export interface QuizConfig {
  id: StepId
  title: string
  answerMs: number
  revealMs: number
  /** The first question waits this long for every phone, also for one that lost its connection. */
  phoneCheck?: { answerMs: number; hint: string }
  build(ctx: Ctx): QuizRound[]
  judge(round: QuizRound, answers: Record<Pid, string>, players: Player[]): Verdict
}

export function makeQuiz(cfg: QuizConfig): StepModule<QuizState> {
  const answerMs = (index: number) => (index === 0 && cfg.phoneCheck ? cfg.phoneCheck.answerMs : cfg.answerMs)
  const inputId = (s: QuizState) => `${cfg.id}:${s.index}`

  return {
    id: cfg.id,

    start(ctx) {
      const rounds = cfg.build(ctx)
      if (rounds.length === 0) return null
      return { stage: 'answer', deadline: ctx.now + answerMs(0), rounds, index: 0, answers: {}, earned: {} }
    },

    screenFor(s, pid, ctx): PhoneScreen {
      if (s.stage !== 'answer') return LOOK_AT_TV
      const round = s.rounds[s.index]
      return {
        kind: 'choice',
        id: inputId(s),
        prompt: round.prompt,
        options: round.options,
        msLeft: msLeft(s, ctx),
        picked: s.answers[pid] ?? null,
      }
    },

    onInput(s, pid, input, ctx) {
      if (s.stage !== 'answer' || input.kind !== 'choice' || input.id !== inputId(s)) return s
      if (pid in s.answers) return s
      if (!s.rounds[s.index].options.some((o) => o.id === input.option)) return s
      const answers = { ...s.answers, [pid]: input.option }
      // Everyone connected has answered: no reason to wait for the timer.
      const awaited = cfg.phoneCheck && s.index === 0 ? ctx.players.map((p) => p.pid) : connectedPids(ctx)
      const deadline = allIn(awaited, answers) ? ctx.now : s.deadline
      return { ...s, answers, deadline }
    },

    onTick(s, ctx) {
      if (s.stage === 'end' || ctx.now < s.deadline) return s
      if (s.stage === 'answer') {
        const verdict = cfg.judge(s.rounds[s.index], s.answers, ctx.players)
        const earned = { ...s.earned }
        for (const [pid, n] of Object.entries(verdict.points)) addPoints(earned, pid, n)
        return { ...s, stage: 'reveal', deadline: ctx.now + cfg.revealMs, earned }
      }
      if (s.index + 1 >= s.rounds.length) return { ...s, stage: 'end' }
      return { ...s, stage: 'answer', deadline: ctx.now + answerMs(s.index + 1), index: s.index + 1, answers: {} }
    },

    done: (s) => s.stage === 'end',

    points: (s) => s.earned,

    tv(s, ctx) {
      const round = s.rounds[s.index]
      const revealed = s.stage !== 'answer'
      return {
        kind: 'question',
        title: `${cfg.title} · ${s.index + 1} of ${s.rounds.length}`,
        prompt: round.prompt,
        ...(round.picture ? { picture: round.picture } : {}),
        options: round.options.map((o) =>
          revealed
            ? {
                ...o,
                count: Object.values(s.answers).filter((a) => a === o.id).length,
                ...(round.correct ? { correct: o.id === round.correct } : {}),
              }
            : o,
        ),
        msLeft: msLeft(s, ctx),
        answered: Object.keys(s.answers),
        ...(cfg.phoneCheck && !revealed ? { hint: cfg.phoneCheck.hint } : {}),
        ...(revealed
          ? {
              reveal: {
                drinks: cfg.judge(round, s.answers, ctx.players).drinks,
                ...(cfg.phoneCheck ? { silent: ctx.players.map((p) => p.pid).filter((pid) => !(pid in s.answers)) } : {}),
                ...(round.note ? { note: round.note } : {}),
                ...(round.revealPicture ? { picture: round.revealPicture } : {}),
              },
            }
          : {}),
      }
    },
  }
}
