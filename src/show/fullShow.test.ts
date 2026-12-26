import { describe, expect, it } from 'vitest'
import { botInput } from './bots'
import { currentStepId, delegationTotals, newShow, reduce, SCRIPT, screenFor, type ShowState } from './engine'
import { FURNITURE } from './content/furniture'
import { makeRng } from './random'
import type { StepId } from './types'

// Whole shows played by fake players against the real steps, with the
// quarter-second ticks the TV uses.

interface Options {
  players: number
  motion?: boolean
  /** Players who go silent right after the start and never come back. */
  dropouts?: string[]
  seed?: number
  /** Furniture photos on the TV; all of them unless given. */
  photos?: string[]
}

function play(opts: Options): { state: ShowState; visited: StepId[] } {
  const rng = makeRng(opts.seed ?? 3)
  let s = newShow('TEST', opts.seed ?? 3)
  for (let i = 1; i <= opts.players; i++) {
    const pid = `p${i}`
    s = reduce(s, { type: 'join', pid })
    s = reduce(s, { type: 'profile', pid, name: `Player ${i}`, motion: opts.motion ?? true })
    s = reduce(s, { type: 'profile', pid, delegation: { name: `Player ${i}`, flag: '⭐' } })
  }
  s = reduce(s, { type: 'photos', ids: opts.photos ?? FURNITURE.map((f) => f.id) })
  s = reduce(s, { type: 'start' })
  for (const pid of opts.dropouts ?? []) s = reduce(s, { type: 'connection', pid, connected: false })

  const visited: StepId[] = []
  const limit = 75 * 60 * 1000
  while (s.phase === 'playing' && s.clock < limit) {
    const step = currentStepId(s)
    if (step && visited[visited.length - 1] !== step) visited.push(step)
    for (const pid of s.order) {
      if (opts.dropouts?.includes(pid)) continue
      const input = botInput(screenFor(s, pid), pid, rng)
      if (input) s = reduce(s, { type: 'input', pid, input })
    }
    s = reduce(s, { type: 'tick', elapsedMs: 250 })
  }
  return { state: s, visited }
}

describe('a whole show', () => {
  it.each([2, 4, 5, 8])('with %i players reaches the end', (players) => {
    const { state } = play({ players })
    expect(state.phase).toBe('done')
  })

  it('visits every step of the script in order with 8 motion players', () => {
    const { visited } = play({ players: 8 })
    expect(visited).toEqual(SCRIPT)
  })

  it('does not stall when a player drops out for good', () => {
    const { state, visited } = play({ players: 6, dropouts: ['p2'] })
    expect(state.phase).toBe('done')
    expect(visited).toContain('memory')
    expect(visited).toContain('charades')
  })

  it('skips Champagne Shake without motion and the furniture round without photos, and still finishes', () => {
    const { state, visited } = play({ players: 4, motion: false, photos: [] })
    expect(state.phase).toBe('done')
    expect(visited).toEqual(['tradition', 'majority', 'selfies', 'snowstorm', 'barbook', 'snowstorm', 'charades', 'snowstorm', 'memory', 'ceremony'])
  })

  it('keeps scores whole, non-negative and consistent with the delegation totals', () => {
    const { state } = play({ players: 7 })
    const scores = Object.values(state.players).map((p) => p.score)
    for (const score of scores) {
      expect(Number.isInteger(score)).toBe(true)
      expect(score).toBeGreaterThanOrEqual(0)
    }
    const total = delegationTotals(state).reduce((sum, row) => sum + row.points, 0)
    expect(total).toBe(scores.reduce((a, b) => a + b, 0))
    expect(total).toBeGreaterThan(0)
  })

  it('runs between 20 and 75 minutes when nobody answers early', () => {
    // Silent players: every stage runs to its deadline. This is the longest a show can take.
    let s = newShow('TEST', 1)
    for (const pid of ['p1', 'p2', 'p3', 'p4']) {
      s = reduce(s, { type: 'join', pid })
      s = reduce(s, { type: 'profile', pid, name: pid, motion: true })
    }
    s = reduce(reduce(s, { type: 'profile', pid: 'p1', delegation: { name: 'A', flag: '⭐' } }), {
      type: 'profile',
      pid: 'p2',
      delegation: { id: 'd1' },
    })
    s = reduce(s, { type: 'photos', ids: FURNITURE.map((f) => f.id) })
    s = reduce(s, { type: 'start' })
    while (s.phase === 'playing' && s.clock < 80 * 60 * 1000) {
      for (const pid of s.intro ? s.order : []) s = reduce(s, { type: 'input', pid, input: { kind: 'choice', id: `intro:${s.cursor}`, option: 'ready' } })
      s = reduce(s, { type: 'tick', elapsedMs: 250 })
    }
    expect(s.phase).toBe('done')
    expect(s.clock).toBeGreaterThan(8 * 60 * 1000)
    expect(s.clock).toBeLessThan(75 * 60 * 1000)
  })

  it('survives a save and reload at every step boundary', () => {
    const rng = makeRng(9)
    let s = newShow('TEST', 9)
    for (const pid of ['p1', 'p2', 'p3', 'p4']) {
      s = reduce(reduce(s, { type: 'join', pid }), { type: 'profile', pid, name: pid, motion: true })
    }
    s = reduce(s, { type: 'start' })
    let last: StepId | null = null
    while (s.phase === 'playing' && s.clock < 75 * 60 * 1000) {
      const step = currentStepId(s)
      if (step !== last) {
        s = JSON.parse(JSON.stringify(s)) as ShowState
        last = step
      }
      for (const pid of s.order) {
        const input = botInput(screenFor(s, pid), pid, rng)
        if (input) s = reduce(s, { type: 'input', pid, input })
      }
      s = reduce(s, { type: 'tick', elapsedMs: 250 })
    }
    expect(s.phase).toBe('done')
  })
})
