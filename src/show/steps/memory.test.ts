import { describe, expect, it } from 'vitest'
import { DRAWINGS } from '../content/memory'
import type { TvView } from '../types'
import { memory } from './memory'
import { cast, Driver, startOrNull } from './testkit'

type Question = Extract<TvView, { kind: 'question' }>

const PIDS = ['p1', 'p2', 'p3', 'p4', 'p5']

function toVote(d: Driver<any>): void {
  for (let i = 0; i <= DRAWINGS.length; i++) for (const pid of PIDS) d.choose(pid, 'done')
}

describe('draw by memory', () => {
  it('names all eight drawings in order, the neighbour last, and moves on when all are done', () => {
    const d = new Driver(memory, cast(5))
    expect(d.s.stage).toBe('ready')
    for (const pid of PIDS) d.choose(pid, 'done')
    for (const drawing of DRAWINGS) {
      expect(d.s.stage).toBe('draw')
      expect(d.tv()).toMatchObject({ prompt: `Draw ${drawing.draw}` })
      for (const pid of PIDS) d.choose(pid, 'done')
    }
    expect(DRAWINGS).toHaveLength(8)
    expect(DRAWINGS[7].draw).toBe('the person to your right')
    expect(d.s.stage).toBe('vote')
  })

  it('gives one point per vote, refuses a vote for yourself and a second vote', () => {
    const d = new Driver(memory, cast(5))
    toVote(d)
    const own = d.screen('p1')
    expect(own.kind === 'choice' && own.options.map((o) => o.id)).toEqual(['p2', 'p3', 'p4', 'p5'])
    d.choose('p1', 'p1')
    expect(d.s.votes).toEqual({})
    d.choose('p1', 'p2')
    d.choose('p1', 'p3')
    d.choose('p2', 'p3')
    d.choose('p3', 'p2')
    d.choose('p4', 'p2')
    d.choose('p5', 'p4')
    expect(d.s.stage).toBe('reveal')
    expect(d.points()).toEqual({ p2: 3, p3: 1, p4: 1 })
    const view = d.tv() as Question
    expect(view.options.filter((o) => o.correct).map((o) => o.id)).toEqual(['p2'])
    expect(view.reveal?.drinks).toEqual([])
  })

  it('runs to the end on its own when nobody taps, without points or a winner', () => {
    const d = new Driver(memory, cast(5))
    d.run(60000 + 8 * 45000 + 20000)
    expect(d.s.stage).toBe('reveal')
    expect((d.tv() as Question).options.some((o) => o.correct)).toBe(false)
    d.run(8 * 25000)
    expect(d.done).toBe(true)
    expect(d.points()).toEqual({})
  })

  it('a disconnected player holds nobody up and can still win votes', () => {
    const players = cast(3)
    players[2].connected = false
    const d = new Driver(memory, players)
    for (let i = 0; i < 9; i++) for (const pid of ['p1', 'p2']) d.choose(pid, 'done')
    d.choose('p1', 'p3')
    d.choose('p2', 'p3')
    expect(d.points()).toEqual({ p3: 2 })
  })

  it('needs two players', () => {
    expect(startOrNull(memory, cast(1))).toBeNull()
  })
})
