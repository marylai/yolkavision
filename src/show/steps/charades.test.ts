import { describe, expect, it } from 'vitest'
import { ACTIVITIES } from '../content/charades'
import { charades } from './charades'
import { cast, Driver, startOrNull } from './testkit'

const start = (n = 4, seed = 1) => new Driver(charades, cast(n), seed)

describe('charades', () => {
  it('has unique activities, enough for 8 players, each with other accepted answers', () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length)
    expect(ACTIVITIES.length).toBeGreaterThanOrEqual(24)
    for (const a of ACTIVITIES) expect(a.accept.length).toBeGreaterThan(0)
  })

  it('gives everyone each role once per round, a new partner every round and no repeated activity', () => {
    for (let n = 4; n <= 8; n++) {
      for (let seed = 1; seed <= 100; seed++) {
        const { turns } = start(n, seed).s
        expect(turns).toHaveLength(n * 3)
        for (const round of [1, 2, 3]) {
          const now = turns.filter((t) => t.round === round)
          expect(new Set(now.map((t) => t.explainer)).size).toBe(n)
          expect(new Set(now.map((t) => t.guesser)).size).toBe(n)
        }
        expect(turns.every((t) => t.explainer !== t.guesser)).toBe(true)
        expect(new Set(turns.map((t) => `${t.explainer}>${t.guesser}`)).size).toBe(turns.length)
        expect(new Set(turns.map((t) => t.activity)).size).toBe(turns.length)
      }
    }
  })

  it('shows the activity and what else counts to the explainer only', () => {
    const d = start()
    const { explainer, activity } = d.s.turns[0]
    const a = ACTIVITIES.find((x) => x.id === activity)!
    for (const stage of ['ready', 'act', 'audience', 'judge']) {
      expect(d.s.stage).toBe(stage)
      expect(JSON.stringify(d.screen(explainer))).toContain(a.name)
      for (const p of d.players.filter((x) => x.pid !== explainer)) expect(JSON.stringify(d.screen(p.pid))).not.toContain(a.name)
      expect(JSON.stringify(d.tv())).not.toContain(a.name)
      if (stage !== 'ready') expect(JSON.stringify(d.screen(explainer))).toContain(a.accept[0])
      d.untilStageChange()
    }
    expect(d.points()).toEqual({}) // nobody tapped
    expect(JSON.stringify(d.tv())).toContain(a.name)
  })

  it('gives 30 seconds, and a point each when the guesser gets it', () => {
    const d = start()
    const { explainer, guesser } = d.s.turns[0]
    d.advance(8000)
    d.advance(29999)
    expect(d.s.stage).toBe('act')
    d.choose(explainer, 'guesser')
    expect(d.points()).toEqual({ [explainer]: 1, [guesser]: 1 })
  })

  it('gives only the explainer a point when the audience gets it, and only after the time is up', () => {
    const d = start()
    const { explainer } = d.s.turns[0]
    d.advance(8000)
    d.choose(explainer, 'audience')
    expect(d.s.stage).toBe('act')
    d.advance(30000)
    d.choose(explainer, 'audience')
    expect(d.points()).toEqual({ [explainer]: 1 })
  })

  it('ignores taps from others and accepts one that arrives as the time runs out', () => {
    const d = start()
    const { explainer, guesser } = d.s.turns[0]
    d.advance(8000)
    const id = 'charades:0:act'
    d.input(guesser, { kind: 'choice', id, option: 'guesser' })
    expect(d.s.stage).toBe('act')
    d.advance(30000)
    d.input(explainer, { kind: 'choice', id, option: 'guesser' })
    d.input(explainer, { kind: 'choice', id, option: 'guesser' })
    expect(d.points()).toEqual({ [explainer]: 1, [guesser]: 1 })
  })

  it('skips the turns of a player who has left', () => {
    const d = start()
    const gone = d.s.turns[1].explainer
    d.players = d.players.map((p) => (p.pid === gone ? { ...p, connected: false } : p))
    const seen = new Set<number>()
    while (!d.done) {
      seen.add(d.s.index)
      d.advance(1000)
    }
    seen.delete(0)
    for (const i of seen) expect([d.s.turns[i].explainer, d.s.turns[i].guesser]).not.toContain(gone)
    expect(seen.size).toBeGreaterThan(0)
  })

  it('needs two players', () => {
    expect(startOrNull(charades, cast(1))).toBeNull()
    expect(startOrNull(charades, cast(2))).not.toBeNull()
  })
})
