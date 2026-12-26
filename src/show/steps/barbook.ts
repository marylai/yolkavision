import { BAR_BOOK, type BarBook } from '../content/barBook'
import { shuffleUntil } from '../random'
import { makeQuiz } from './quiz'

// Gay Bar or Christian Book?: a name, two buttons. A drinking round: the
// wrong and the silent sip.

/** More of the same kind in a row than this feels rigged. */
const MAX_RUN = 3

function longestRun(order: BarBook[]): number {
  let run = 0
  let longest = 0
  order.forEach((x, i) => {
    run = i > 0 && x.kind === order[i - 1].kind ? run + 1 : 1
    longest = Math.max(longest, run)
  })
  return longest
}

export const barbook = makeQuiz({
  id: 'barbook',
  title: 'Gay Bar or Christian Book?',
  answerMs: 10000,
  revealMs: 6000,
  // The game is played once, so every name is asked.
  build: (ctx) =>
    shuffleUntil(BAR_BOOK, (order) => longestRun(order) <= MAX_RUN, ctx.rng).map((x) => ({
      prompt: x.name,
      // A cover or a bar sign gives the answer away, so it waits for the reveal.
      revealPicture: x.id,
      options: [
        { id: 'bar', label: 'Gay bar' },
        { id: 'book', label: 'Christian book' },
      ],
      correct: x.kind,
      note: x.note,
    })),
  judge: (round, answers, players) => ({
    points: Object.fromEntries(players.filter((p) => answers[p.pid] === round.correct).map((p) => [p.pid, 1])),
    drinks: players.filter((p) => answers[p.pid] !== round.correct).map((p) => p.pid),
  }),
})
