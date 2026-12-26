import { EXTRA_NAMES, FURNITURE, type Furniture } from '../content/furniture'
import { pick, shuffle, shuffleUntil } from '../random'
import type { Rng } from '../types'
import { makeQuiz } from './quiz'

// Meet the Furniture: a product photo and four human names. A dry round.
// Every item whose photo the host has loaded is asked; with no photos the
// round is skipped.

/** The wrong names, half the time with one of them swapped for an extra name. */
function wrongNames(f: Furniture, rng: Rng): string[] {
  const wrong = shuffle(f.wrong, rng)
  if (rng() < 0.5) return wrong
  const extra = pick(EXTRA_NAMES.filter((name) => name !== f.name && !wrong.includes(name)), 1, rng)
  return [...wrong.slice(1), ...extra]
}

/** The same name never comes twice in a row. */
const spread = (order: Furniture[]) => order.every((f, i) => i === 0 || f.name !== order[i - 1].name)

export const furniture = makeQuiz({
  id: 'furniture',
  title: 'Meet the Furniture',
  answerMs: 15000,
  revealMs: 6000,
  build: (ctx) =>
    shuffleUntil(FURNITURE.filter((f) => ctx.photos.includes(f.id)), spread, ctx.rng).map((f) => ({
      prompt: `What is this ${f.thing} called?`,
      picture: f.id,
      options: shuffle([f.name, ...wrongNames(f, ctx.rng)], ctx.rng).map((name) => ({ id: name, label: name })),
      correct: f.name,
      note: f.note,
    })),
  judge: (round, answers, players) => ({
    points: Object.fromEntries(players.filter((p) => answers[p.pid] === round.correct).map((p) => [p.pid, 1])),
    drinks: [],
  }),
})
