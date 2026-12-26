import { MAJORITY } from '../content/majority'
import { pick } from '../random'
import type { Pid, Player } from '../types'
import { makeQuiz, type QuizRound, type Verdict } from './quiz'

// Majority Rules: a two-way question. The bigger side scores, the
// smaller side drinks. Staying silent counts against you.

export function judgeMajority(_round: QuizRound, answers: Record<Pid, string>, players: Player[]): Verdict {
  const a = players.filter((p) => answers[p.pid] === 'a').map((p) => p.pid)
  const b = players.filter((p) => answers[p.pid] === 'b').map((p) => p.pid)
  const silent = players.filter((p) => !(p.pid in answers)).map((p) => p.pid)
  if (a.length === b.length) return { points: {}, drinks: players.map((p) => p.pid) }
  const [winners, losers] = a.length > b.length ? [a, b] : [b, a]
  return { points: Object.fromEntries(winners.map((pid) => [pid, 1])), drinks: [...losers, ...silent] }
}

export const majority = makeQuiz({
  id: 'majority',
  title: 'Majority Rules',
  answerMs: 15000,
  revealMs: 6000,
  build: (ctx) =>
    pick(MAJORITY, 8, ctx.rng).map((q) => ({
      prompt: q.prompt,
      options: [
        { id: 'a', label: q.a },
        { id: 'b', label: q.b },
      ],
    })),
  judge: judgeMajority,
})
