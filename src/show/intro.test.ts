import { describe, expect, it } from 'vitest'
import { INTROS } from './content/intros'
import { currentStepId, newShow, reduce, SCRIPT, screenFor, tvView, type ShowState } from './engine'

// The rules slides and Skip game, against the real steps.

function begun(n = 3): ShowState {
  let s = newShow('TEST', 4)
  for (let i = 1; i <= n; i++) {
    s = reduce(s, { type: 'join', pid: `p${i}` })
    s = reduce(s, { type: 'profile', pid: `p${i}`, name: `Player ${i}`, motion: true })
  }
  return reduce(s, { type: 'start' })
}

const ready = (s: ShowState, pid: string) =>
  reduce(s, { type: 'input', pid, input: { kind: 'choice', id: `intro:${s.cursor}`, option: 'ready' } })

describe('rules slides', () => {
  it('every game but the surprise and the ceremony has one', () => {
    for (const id of new Set(SCRIPT)) expect(!!INTROS[id], id).toBe(id !== 'snowstorm' && id !== 'ceremony')
  })

  it('waits as long as it takes, and the game starts on a full clock when the last player is ready', () => {
    let s = begun()
    expect(tvView(s)).toMatchObject({ kind: 'intro', title: 'Whose Tradition?', index: 1, of: 8 })
    s = ready(ready(s, 'p1'), 'p2')
    s = reduce(s, { type: 'tick', elapsedMs: 600_000 })
    expect(tvView(s)).toMatchObject({ kind: 'intro', ready: ['p1', 'p2'] })
    expect(screenFor(s, 'p1')).toMatchObject({ picked: 'ready' })
    s = ready(s, 'p3')
    expect(tvView(s)).toMatchObject({ kind: 'question', msLeft: 60_000 })
  })

  it('does not wait for a phone that lost its connection', () => {
    let s = ready(ready(begun(), 'p1'), 'p2')
    s = reduce(s, { type: 'connection', pid: 'p3', connected: false })
    s = reduce(s, { type: 'tick', elapsedMs: 250 })
    expect(s.intro).toBeNull()
  })

  it('Space starts the game without waiting', () => {
    const s = reduce(begun(), { type: 'skip' })
    expect(s.intro).toBeNull()
    expect(currentStepId(s)).toBe('tradition')
  })
})

describe('skip game', () => {
  it('goes to the next game from the slide and from the middle of a game, to the end of the show', () => {
    let s = reduce(begun(), { type: 'skipGame' })
    expect(currentStepId(s)).toBe('majority')
    expect(s.intro).toEqual({})
    s = reduce(reduce(s, { type: 'skip' }), { type: 'skipGame' })
    expect(currentStepId(s)).toBe('selfies')
    for (let i = 0; i < SCRIPT.length; i++) s = reduce(s, { type: 'skipGame' })
    expect(s.phase).toBe('done')
  })

  it('keeps the points earned before the skip', () => {
    let s = reduce(reduce(begun(), { type: 'skipGame' }), { type: 'skip' })
    for (const pid of ['p1', 'p2', 'p3']) {
      const screen = screenFor(s, pid)
      if (screen.kind !== 'choice') throw new Error('no question')
      s = reduce(s, { type: 'input', pid, input: { kind: 'choice', id: screen.id, option: screen.options[0].id } })
    }
    s = reduce(s, { type: 'skipGame' })
    expect(Object.values(s.players).map((p) => p.score)).toEqual([1, 1, 1])
  })
})

describe('pause', () => {
  it('stops the clock and the taps, on the slide and in a game', () => {
    let s = reduce(begun(), { type: 'pause' })
    s = ready(ready(ready(s, 'p1'), 'p2'), 'p3')
    expect(s.intro).toEqual({})
    s = reduce(reduce(s, { type: 'resume' }), { type: 'skip' })
    const before = reduce(s, { type: 'pause' })
    const screen = screenFor(before, 'p1')
    if (screen.kind !== 'choice') throw new Error('no question')
    let after = reduce(before, { type: 'input', pid: 'p1', input: { kind: 'choice', id: screen.id, option: screen.options[0].id } })
    after = reduce(after, { type: 'tick', elapsedMs: 60_000 })
    expect(after).toEqual(before)
  })
})
