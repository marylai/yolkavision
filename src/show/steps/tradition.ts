import { TRADITIONS } from '../content/traditions'
import { shuffle } from '../random'
import { makeQuiz } from './quiz'

// Whose Tradition?: the warmup that opens the show. A New Year custom and
// four countries. No points and no drinks: it is there to see that every
// phone works, and a broken phone must not cost anybody a place.

export const tradition = makeQuiz({
  id: 'tradition',
  title: 'Warmup: Whose Tradition?',
  answerMs: 15000,
  revealMs: 7000,
  phoneCheck: { answerMs: 60000, hint: 'Phone check, no points yet. Your face gets a tick when your answer arrives.' },
  build: (ctx) =>
    shuffle(TRADITIONS, ctx.rng).map((t) => ({
      prompt: t.custom,
      options: shuffle([t.country, ...t.wrong], ctx.rng).map((country) => ({ id: country, label: country })),
      correct: t.country,
      note: t.fact,
    })),
  judge: () => ({ points: {}, drinks: [] }),
})
