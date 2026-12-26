import type { Rng } from './types'

// Seeded randomness. The engine stores the generator's state in the show
// state, so a saved show continues with the same sequence after a reload.

export interface Seeded {
  next: Rng
  /** The value to pass to `seeded` to continue this sequence. */
  state(): number
}

/** mulberry32 */
export function seeded(state: number): Seeded {
  let a = state >>> 0
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    state: () => a,
  }
}

export function makeRng(seed: number): Rng {
  return seeded(seed).next
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** A shuffle that satisfies `ok`. After 500 tries it settles for the last one, so it always returns. */
export function shuffleUntil<T>(items: readonly T[], ok: (order: T[]) => boolean, rng: Rng): T[] {
  let order = shuffle(items, rng)
  for (let i = 0; i < 500 && !ok(order); i++) order = shuffle(items, rng)
  return order
}

/** `n` distinct items, fewer when the list is shorter. */
export function pick<T>(items: readonly T[], n: number, rng: Rng): T[] {
  return shuffle(items, rng).slice(0, n)
}

/** Maps every item to a different item. Needs at least 2 items. */
export function derangement<T>(items: readonly T[], rng: Rng): Map<T, T> {
  if (items.length < 2) throw new Error('derangement needs at least 2 items')
  // A shuffled ring: everyone points at the next one, so nobody points at themselves.
  const ring = shuffle(items, rng)
  const out = new Map<T, T>()
  ring.forEach((item, i) => out.set(item, ring[(i + 1) % ring.length]))
  return out
}
