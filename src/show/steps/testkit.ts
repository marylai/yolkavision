import { makeRng } from '../random'
import type { Ctx, Delegation, PhoneInput, PhoneScreen, Pid, Player, Rng, Staged, StepModule, TvView } from '../types'

// Test helpers: a cast of players and a driver that plays one step the
// way the engine does (tick after every input).

/** p1..pn, paired into delegations d1 (p1, p2), d2 (p3, p4)... An odd last player is alone. */
export function cast(n: number, overrides: Partial<Player> = {}): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    pid: `p${i + 1}`,
    name: `Player ${i + 1}`,
    delegationId: `d${Math.floor(i / 2) + 1}`,
    selfie: null,
    motion: true,
    connected: true,
    score: 0,
    ...overrides,
  }))
}

export function delegationsOf(players: Player[]): Delegation[] {
  const ids = [...new Set(players.map((p) => p.delegationId).filter((id): id is string => id !== null))]
  return ids.map((id) => ({ id, name: `Team ${id}`, flag: '⭐' }))
}

export class Driver<S extends Staged> {
  now = 0
  s: S
  private rng: Rng

  constructor(
    private mod: StepModule<S>,
    public players: Player[],
    seed = 1,
    private photos: string[] = [],
  ) {
    this.rng = makeRng(seed)
    const started = mod.start(this.ctx())
    if (!started) throw new Error('step refused to start')
    this.s = started
  }

  ctx(): Ctx {
    return { players: this.players, delegations: delegationsOf(this.players), now: this.now, rng: this.rng, photos: this.photos }
  }

  tick(): void {
    // Like the engine: one stage change per call, repeated until stable.
    for (let i = 0; i < 20; i++) {
      const next = this.mod.onTick(this.s, this.ctx())
      if (next === this.s) return
      this.s = next
    }
  }

  advance(ms: number): void {
    this.now += ms
    this.tick()
  }

  /** Lets `ms` pass in quarter-second ticks, the way the TV does. */
  run(ms: number): void {
    for (let t = 0; t < ms; t += 250) this.advance(250)
  }

  input(pid: Pid, input: PhoneInput): void {
    this.s = this.mod.onInput(this.s, pid, input, this.ctx())
    this.tick()
  }

  screen(pid: Pid): PhoneScreen {
    return this.mod.screenFor(this.s, pid, this.ctx())
  }

  /** Taps an option on whatever choice screen this player has. */
  choose(pid: Pid, option: string): void {
    const screen = this.screen(pid)
    if (screen.kind !== 'choice') throw new Error(`${pid} has no choice screen (has ${screen.kind})`)
    this.input(pid, { kind: 'choice', id: screen.id, option })
  }

  /** Sends a picture for whatever draw or photo screen this player has. */
  send(pid: Pid, media: string): void {
    const screen = this.screen(pid)
    if (screen.kind !== 'draw' && screen.kind !== 'photo') throw new Error(`${pid} has no picture screen`)
    this.input(pid, { kind: 'media', id: screen.id, media })
  }

  motion(pid: Pid, energy: number, faceDown = false): void {
    const screen = this.screen(pid)
    if (screen.kind !== 'motion') return
    this.input(pid, { kind: 'motion', id: screen.id, energy, faceDown })
  }

  tv(): TvView {
    return this.mod.tv(this.s, this.ctx())
  }

  get done(): boolean {
    return this.mod.done(this.s)
  }

  points(): Record<Pid, number> {
    return this.mod.points(this.s, this.ctx())
  }

  /** Lets time pass in steps until the stage name changes. */
  untilStageChange(stepMs = 250, limitMs = 120000): void {
    const before = this.s.stage
    for (let t = 0; t < limitMs && this.s.stage === before; t += stepMs) this.advance(stepMs)
  }
}

export function startOrNull<S extends Staged>(mod: StepModule<S>, players: Player[]): S | null {
  return mod.start({ players, delegations: delegationsOf(players), now: 0, rng: makeRng(1), photos: [] })
}
