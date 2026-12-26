import { describe, expect, it } from 'vitest'
import { isFaceDown, mean, peak, TUNING } from '../motion'
import type { TvView } from '../types'
import { ceremony } from './ceremony'
import { freeze } from './freeze'
import { shake } from './shake'
import { snowstorm } from './snowstorm'
import { cast, Driver, startOrNull } from './testkit'

type Freeze = Extract<TvView, { kind: 'freeze' }>
type Shake = Extract<TvView, { kind: 'shake' }>
type Snow = Extract<TvView, { kind: 'snowstorm' }>
type Ceremony = Extract<TvView, { kind: 'ceremony' }>

describe('motion maths', () => {
  it('reads face down from gravity, with opposite signs per platform', () => {
    expect(isFaceDown(null, 9.8, 'ios')).toBe(true)
    expect(isFaceDown(null, -9.8, 'ios')).toBe(false)
    expect(isFaceDown(null, -9.8, 'android')).toBe(true)
    expect(isFaceDown(null, 9.8, 'android')).toBe(false)
    expect(isFaceDown(null, 0.3, 'ios')).toBe(false) // upright in a hand
    expect(isFaceDown(null, -9.8, 'other')).toBe(true)
  })
  it('tolerates a tilted head up to about 35 degrees', () => {
    expect(isFaceDown(null, 9.81 * Math.cos((30 * Math.PI) / 180), 'ios')).toBe(true)
    expect(isFaceDown(null, 9.81 * Math.cos((45 * Math.PI) / 180), 'ios')).toBe(false)
  })
  it('falls back to the tilt angle when gravity is missing', () => {
    expect(isFaceDown(178, null, 'android')).toBe(true)
    expect(isFaceDown(-170, null, 'android')).toBe(true)
    expect(isFaceDown(10, null, 'android')).toBe(false)
    expect(isFaceDown(null, null, 'android')).toBe(false)
  })
  it('peak and mean handle empty lists', () => {
    expect(peak([])).toBe(0)
    expect(mean([])).toBe(0)
    expect(peak([1, 5, 2])).toBe(5)
    expect(mean([1, 2, 3])).toBe(2)
  })
})

describe('freeze', () => {
  /** Plays one dance stage with everyone dancing hard, up to the measure stage. */
  function toMeasure(d: Driver<any>, dancers: string[]) {
    while (d.s.stage === 'dance') {
      for (const pid of dancers) d.motion(pid, 5)
      d.advance(250)
    }
    while (d.s.stage === 'grace') d.advance(250)
  }

  it('a player who moves drinks, a player who stays still scores 1', () => {
    const d = new Driver(freeze, cast(3))
    toMeasure(d, ['p1', 'p2', 'p3'])
    d.motion('p1', TUNING.moveLimit + 1)
    d.motion('p2', TUNING.moveLimit - 0.5)
    d.run(3000)
    expect(d.s.stage).toBe('verdict')
    const view = d.tv() as Freeze
    expect(view.moved).toEqual(['p1'])
    expect(view.still).toEqual(['p2', 'p3']) // p3 sent nothing in the measure stage: still
    expect(view.lazy).toEqual([])
    expect(d.points()).toEqual({ p2: 1, p3: 1 })
  })

  it('drops samples that arrive during the grace period', () => {
    const d = new Driver(freeze, cast(2))
    while (d.s.stage === 'dance') {
      d.motion('p1', 5)
      d.motion('p2', 5)
      d.advance(250)
    }
    expect(d.s.stage).toBe('grace')
    d.motion('p1', 20)
    expect(d.s.movePeak).toEqual({})
  })

  it('a lazy dancer drinks even when still at the freeze', () => {
    const d = new Driver(freeze, cast(2))
    while (d.s.stage === 'dance') {
      d.motion('p1', 5)
      d.motion('p2', 0.2)
      d.advance(250)
    }
    d.run(700 + 3000)
    const view = d.tv() as Freeze
    expect(view.lazy).toEqual(['p2'])
    expect(view.still).toEqual(['p1', 'p2'])
  })

  it('gives no verdict to a phone that sent nothing all round', () => {
    const d = new Driver(freeze, cast(3))
    toMeasure(d, ['p1', 'p2'])
    d.run(3000)
    const view = d.tv() as Freeze
    expect([...view.moved, ...view.lazy, ...view.still]).not.toContain('p3')
  })

  it('needs 2 motion players; players without motion sit out', () => {
    const players = cast(3)
    players[1].motion = false
    players[2].motion = false
    expect(startOrNull(freeze, players)).toBeNull()
    players[2].motion = true
    const d = new Driver(freeze, players)
    expect(d.screen('p2')).toMatchObject({ kind: 'wait' })
    expect(d.s.eligible).toEqual(['p1', 'p3'])
  })

  it('runs 5 freezes with dances of 8 to 20 seconds and ends with no input', () => {
    const d = new Driver(freeze, cast(2))
    const lengths: number[] = []
    for (let i = 0; i < 5; i++) {
      expect(d.s.round).toBe(i)
      lengths.push(d.s.deadline - d.now)
      d.untilStageChange() // dance
      d.run(700 + 3000 + 5000)
    }
    expect(d.done).toBe(true)
    for (const ms of lengths) {
      expect(ms).toBeGreaterThanOrEqual(8000)
      expect(ms).toBeLessThanOrEqual(20000)
    }
    expect(d.points()).toEqual({})
  })
})

describe('shake', () => {
  // cast(4): d1 = p1 + p2, d2 = p3 + p4
  it('the first delegation to pop gets 3 each, the second 2', () => {
    const d = new Driver(shake, cast(4))
    const big = TUNING.popPressure * 2 // one sample from one of two members pops the bottle
    d.motion('p3', big)
    d.motion('p1', big)
    expect(d.s.stage).toBe('result')
    expect(d.points()).toEqual({ p3: 3, p4: 3, p1: 2, p2: 2 })
    const view = d.tv() as Shake
    expect(view.bottles.find((b) => b.delegationId === 'd2')?.popOrder).toBe(1)
    expect(view.final).toBe(true)
  })

  it('averages pressure over the members with motion', () => {
    const d = new Driver(shake, cast(4))
    d.motion('p1', 100)
    expect(d.s.pressure.d1).toBe(50)
    const players = cast(4)
    players[1].motion = false
    const solo = new Driver(shake, players)
    solo.motion('p1', 100)
    expect(solo.s.pressure.d1).toBe(100)
  })

  it('ranks unpopped delegations by pressure at the deadline; members without motion still score', () => {
    const players = cast(6)
    players[5].motion = false // p6, in d3 with p5
    const d = new Driver(shake, players)
    d.motion('p5', 300)
    d.motion('p1', 100)
    d.run(20000)
    expect(d.s.ranking).toEqual(['d3', 'd1', 'd2'])
    expect(d.points()).toEqual({ p5: 3, p6: 3, p1: 2, p2: 2, p3: 1, p4: 1 })
  })

  it('needs two delegations with motion', () => {
    const players = cast(4)
    players[2].motion = false
    players[3].motion = false
    expect(startOrNull(shake, players)).toBeNull()
  })
})

describe('snowstorm', () => {
  it('needs one second of consecutive face-down samples', () => {
    const d = new Driver(snowstorm, cast(2))
    d.motion('p1', 0, true)
    d.advance(500)
    d.motion('p1', 0, false) // slipped off
    d.advance(250)
    d.motion('p1', 0, true)
    d.advance(750)
    d.motion('p1', 0, true)
    expect(d.s.safe).toEqual([])
    d.advance(250)
    d.motion('p1', 0, true)
    expect(d.s.safe).toEqual(['p1'])
  })

  function hold(d: Driver<any>, pid: string) {
    d.motion(pid, 0, true)
    d.advance(1000)
    d.motion(pid, 0, true)
  }

  it('when everyone makes it, the last one drinks', () => {
    const d = new Driver(snowstorm, cast(3))
    hold(d, 'p2')
    hold(d, 'p3')
    hold(d, 'p1')
    expect(d.s.stage).toBe('verdict')
    expect((d.tv() as Snow).drinks).toEqual(['p1'])
  })

  it('everyone who did not make it drinks', () => {
    const d = new Driver(snowstorm, cast(3))
    hold(d, 'p2')
    expect((d.tv() as Snow).drinks).toBeNull()
    d.run(10000)
    expect((d.tv() as Snow).drinks).toEqual(['p1', 'p3'])
    d.run(5000)
    expect(d.done).toBe(true)
    expect(d.points()).toEqual({})
  })

  it('each snowstorm has its own input id', () => {
    const d = new Driver(snowstorm, cast(2))
    d.input('p1', { kind: 'motion', id: 'snow:999', energy: 0, faceDown: true })
    expect(d.s.holdSince).toEqual({})
  })
})

describe('ceremony', () => {
  it('reveals the lowest delegation first, one every 4 seconds, then ends', () => {
    const players = cast(4)
    players[0].score = 5
    players[1].score = 2
    players[2].score = 1
    const d = new Driver(ceremony, players)
    expect((d.tv() as Ceremony).rows).toEqual([
      { delegationId: 'd2', points: 1 },
      { delegationId: 'd1', points: 7 },
    ])
    expect((d.tv() as Ceremony).revealed).toBe(0)
    d.run(4000)
    expect((d.tv() as Ceremony).revealed).toBe(1)
    d.run(4000)
    expect((d.tv() as Ceremony).revealed).toBe(2)
    expect(d.done).toBe(false)
    d.run(6000)
    expect(d.done).toBe(true)
  })
})
