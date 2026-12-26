import { describe, expect, it } from 'vitest'
import { newShow, reduce, screenFor, tvView, withSteps, type ShowEvent, type ShowState } from './engine'
import { derangement, makeRng, seeded, shuffle } from './random'
import type { Staged, StepId, StepModule } from './types'

interface Stub extends Staged {
  got: string[]
  roll: number
}

/** Two stages of one second each, then done. Awards 3 points to p1. */
const stub: StepModule<Stub> = {
  id: 'majority',
  start: (ctx) => ({ stage: 'a', deadline: ctx.now + 1000, got: [], roll: ctx.rng() }),
  screenFor: (s) => ({ kind: 'wait', text: s.stage }),
  onInput: (s, pid) => ({ ...s, got: [...s.got, pid] }),
  onTick(s, ctx) {
    if (ctx.now < s.deadline) return s
    return s.stage === 'a' ? { ...s, stage: 'b', deadline: ctx.now + 1000 } : { ...s, stage: 'end' }
  },
  done: (s) => s.stage === 'end',
  points: () => ({ p1: 3 }),
  tv: (s) => ({ kind: 'collect', title: s.stage, prompt: '', msLeft: 0, done: [] }),
}

const never: StepModule<Stub> = { ...stub, id: 'selfies', start: () => null }

const STEPS = { majority: stub, selfies: never, tradition: { ...stub, id: 'tradition' as const, points: () => ({}) } }
const ORDER: StepId[] = ['majority', 'selfies', 'tradition']

function run(state: ShowState, ...events: ShowEvent[]): ShowState {
  return withSteps(STEPS, ORDER, () => events.reduce(reduce, state))
}

function lobby(n: number): ShowState {
  let s = newShow('ABCD', 7)
  for (let i = 1; i <= n; i++) {
    s = run(s, { type: 'join', pid: `p${i}` }, { type: 'profile', pid: `p${i}`, name: `Player ${i}` })
  }
  return s
}

const started = (n = 3) => run(lobby(n), { type: 'start' })

describe('randomness', () => {
  it('gives the same sequence for the same seed', () => {
    const a = makeRng(42)
    const b = makeRng(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('continues a sequence from its saved state', () => {
    const first = seeded(5)
    first.next()
    const resumed = seeded(first.state())
    expect(resumed.next()).toBe(first.next())
  })
  it('shuffle keeps every item', () => {
    expect(shuffle([1, 2, 3, 4, 5], makeRng(1)).sort()).toEqual([1, 2, 3, 4, 5])
  })
  it('derangement maps nobody to themselves', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const items of [['a', 'b'], ['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd', 'e', 'f', 'g']]) {
        const map = derangement(items, makeRng(seed))
        expect([...map.keys()].sort()).toEqual(items)
        expect([...map.values()].sort()).toEqual(items)
        for (const [from, to] of map) expect(to).not.toBe(from)
      }
    }
  })
})

describe('lobby', () => {
  it('trims and caps names, ignores empty ones', () => {
    let s = run(newShow('ABCD', 1), { type: 'join', pid: 'p1' })
    s = run(s, { type: 'profile', pid: 'p1', name: '   Anna-Maria-Something-Long   ' })
    expect(s.players.p1.name).toBe('Anna-Maria-Somet')
    s = run(s, { type: 'profile', pid: 'p1', name: '   ' })
    expect(s.players.p1.name).toBe('Anna-Maria-Somet')
  })

  it('caps a delegation at two players', () => {
    let s = lobby(3)
    s = run(s, { type: 'profile', pid: 'p1', delegation: { name: 'Snow', flag: '❄️' } })
    s = run(s, { type: 'profile', pid: 'p2', delegation: { id: 'd1' } })
    s = run(s, { type: 'profile', pid: 'p3', delegation: { id: 'd1' } })
    expect(s.players.p1.delegationId).toBe('d1')
    expect(s.players.p2.delegationId).toBe('d1')
    expect(s.players.p3.delegationId).toBeNull()
  })

  it('needs two named players to start and drops nameless phones', () => {
    let s = run(newShow('ABCD', 1), { type: 'join', pid: 'p1' }, { type: 'profile', pid: 'p1', name: 'A' })
    s = run(s, { type: 'join', pid: 'ghost' })
    expect(run(s, { type: 'start' }).phase).toBe('lobby')
    s = run(s, { type: 'join', pid: 'p2' }, { type: 'profile', pid: 'p2', name: 'B' }, { type: 'start' })
    expect(s.phase).toBe('playing')
    expect(s.order).toEqual(['p1', 'p2'])
    expect(s.players.ghost).toBeUndefined()
  })

  it('puts players without a delegation into their own', () => {
    const s = started(2)
    expect(s.players.p1.delegationId).toBe('d1')
    expect(s.delegations.d1.name).toBe('Player 1')
    expect(s.players.p2.delegationId).toBe('d2')
  })

  it('rejects unknown phones after start, keeps known ones', () => {
    const s = run(started(), { type: 'join', pid: 'late' }, { type: 'join', pid: 'p1' })
    expect(s.order).toEqual(['p1', 'p2', 'p3'])
  })

  it('ignores name and delegation changes after start, accepts motion', () => {
    const s = run(started(), { type: 'profile', pid: 'p1', name: 'Other', motion: true, delegation: { id: 'd2' } })
    expect(s.players.p1).toMatchObject({ name: 'Player 1', motion: true, delegationId: 'd1' })
  })
})

describe('running the script', () => {
  it('ends a stage on its deadline with no inputs', () => {
    let s = started()
    expect(s.step?.stage).toBe('a')
    s = run(s, { type: 'tick', elapsedMs: 999 })
    expect(s.step?.stage).toBe('a')
    s = run(s, { type: 'tick', elapsedMs: 1 })
    expect(s.step?.stage).toBe('b')
  })

  it('applies points once when a step finishes and skips a step that cannot start', () => {
    let s = run(started(), { type: 'tick', elapsedMs: 1000 }, { type: 'tick', elapsedMs: 1000 })
    expect(s.players.p1.score).toBe(3)
    expect(s.cursor).toBe(2) // 'selfies' returned null and was skipped
    s = run(s, { type: 'tick', elapsedMs: 1000 }, { type: 'tick', elapsedMs: 1000 })
    expect(s.phase).toBe('done')
    expect(s.players.p1.score).toBe(3)
    expect(tvView(s)).toEqual({ kind: 'done' })
  })

  it('pause stops the clock, resume continues', () => {
    let s = run(started(), { type: 'pause' }, { type: 'tick', elapsedMs: 5000 })
    expect(s.clock).toBe(0)
    s = run(s, { type: 'resume' }, { type: 'tick', elapsedMs: 400 })
    expect(s.clock).toBe(400)
  })

  it('skip ends the current stage at once', () => {
    const s = run(started(), { type: 'skip' })
    expect(s.step?.stage).toBe('b')
  })

  it('passes inputs to the step, but not from strangers or before start', () => {
    const input = { kind: 'choice', id: 'x', option: 'a' } as const
    expect(run(lobby(2), { type: 'input', pid: 'p1', input }).step).toBeNull()
    const s = run(started(), { type: 'input', pid: 'p2', input }, { type: 'input', pid: 'nobody', input })
    expect(s.step?.got).toEqual(['p2'])
  })

  it('survives a JSON round trip mid-step', () => {
    const s = run(started(), { type: 'tick', elapsedMs: 1000 })
    const copy = JSON.parse(JSON.stringify(s)) as ShowState
    const event: ShowEvent = { type: 'tick', elapsedMs: 1000 }
    expect(run(copy, event)).toEqual(run(s, event))
  })

  it('replays identically from the same seed, differently from another', () => {
    expect(started().step?.roll).toBe(started().step?.roll)
    const other = withSteps(STEPS, ORDER, () => {
      let s = newShow('ABCD', 8)
      for (const pid of ['p1', 'p2']) {
        s = reduce(reduce(s, { type: 'join', pid }), { type: 'profile', pid, name: pid })
      }
      return reduce(s, { type: 'start' })
    })
    expect(other.step?.roll).not.toBe(started().step?.roll)
  })

  it('gives each phone the step screen while playing', () => {
    expect(screenFor(lobby(2), 'p1').kind).toBe('wait')
    expect(withSteps(STEPS, ORDER, () => screenFor(started(), 'p1'))).toEqual({ kind: 'wait', text: 'a' })
  })
})
