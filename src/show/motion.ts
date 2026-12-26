// Motion maths. The thresholds here are first guesses and get tuned on
// real phones through the calibration page.

export const TUNING = {
  /** Peak acceleration (m/s², gravity removed) above which a frozen player "moved". */
  moveLimit: 1.5,
  /** Mean acceleration below which a dancer was not dancing. */
  danceMin: 1.0,
  /**
   * Summed shake energy at which a bottle pops. At 800 it took Masha about
   * 3 seconds on a real phone (2026-12-26), so 4000 is about 15.
   */
  popPressure: 4000,
}

export type Platform = 'ios' | 'android' | 'other'

const GRAVITY = 9.81
/** Within 35 degrees of flat. */
const FLAT_ENOUGH = GRAVITY * Math.cos((35 * Math.PI) / 180)

/**
 * True when the screen points at the floor, as it does with the phone
 * lying on top of a head. `gz` is the z axis of acceleration including
 * gravity. iPhones and Android phones report it with opposite signs.
 */
export function isFaceDown(beta: number | null, gz: number | null, platform: Platform): boolean {
  if (gz !== null) return (platform === 'ios' ? gz : -gz) > FLAT_ENOUGH
  // No gravity reading: fall back to the tilt angle. Face up is 0, face down is ±180.
  return beta !== null && Math.abs(beta) > 145
}

export function peak(samples: number[]): number {
  return samples.reduce((max, n) => Math.max(max, n), 0)
}

export function mean(samples: number[]): number {
  return samples.length === 0 ? 0 : samples.reduce((sum, n) => sum + n, 0) / samples.length
}
