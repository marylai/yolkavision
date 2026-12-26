import { describe, expect, it } from 'vitest'
import { BAR_BOOK } from '../content/barBook'
import { COURT } from '../content/court'
import { EXTRA_NAMES, FURNITURE } from '../content/furniture'
import { MAJORITY } from '../content/majority'
import { TRADITIONS } from '../content/traditions'
import type { TvView } from '../types'
import { itemOf, PICTURE_IDS } from '../host/photos'
import { barbook } from './barbook'
import { court } from './court'
import { furniture } from './furniture'
import { majority } from './majority'
import { cast, Driver, startOrNull } from './testkit'
import { tradition } from './tradition'

type Question = Extract<TvView, { kind: 'question' }>
type Court = Extract<TvView, { kind: 'court' }>

describe('majority', () => {
  it('3 against 1: the majority scores 1 each, the minority drinks', () => {
    const d = new Driver(majority, cast(4))
    d.choose('p1', 'a')
    d.choose('p2', 'a')
    d.choose('p3', 'a')
    d.choose('p4', 'b')
    expect(d.s.stage).toBe('reveal') // everyone answered, no waiting
    expect(d.points()).toEqual({ p1: 1, p2: 1, p3: 1 })
    const view = d.tv() as Question
    expect(view.reveal?.drinks).toEqual(['p4'])
    expect(view.options.map((o) => o.count)).toEqual([3, 1])
  })

  it('2 against 2: nobody scores, everyone drinks', () => {
    const d = new Driver(majority, cast(4))
    d.choose('p1', 'a')
    d.choose('p2', 'a')
    d.choose('p3', 'b')
    d.choose('p4', 'b')
    expect(d.points()).toEqual({})
    expect((d.tv() as Question).reveal?.drinks).toEqual(['p1', 'p2', 'p3', 'p4'])
  })

  it('a silent player drinks and scores nothing', () => {
    const d = new Driver(majority, cast(4))
    d.choose('p1', 'a')
    d.choose('p2', 'a')
    d.choose('p3', 'b')
    expect(d.s.stage).toBe('answer') // p4 is connected and has not answered
    d.advance(15000)
    expect(d.points()).toEqual({ p1: 1, p2: 1 })
    expect((d.tv() as Question).reveal?.drinks).toEqual(['p3', 'p4'])
  })

  it('does not wait for a disconnected player', () => {
    const players = cast(3)
    players[2].connected = false
    const d = new Driver(majority, players)
    d.choose('p1', 'a')
    d.choose('p2', 'a')
    expect(d.s.stage).toBe('reveal')
  })

  it('ignores a second tap, a stale id and an unknown option', () => {
    const d = new Driver(majority, cast(4))
    d.choose('p1', 'a')
    d.input('p1', { kind: 'choice', id: 'majority:0', option: 'b' })
    d.input('p2', { kind: 'choice', id: 'majority:5', option: 'a' })
    d.input('p3', { kind: 'choice', id: 'majority:0', option: 'zzz' })
    expect(d.s.answers).toEqual({ p1: 'a' })
  })

  it('hides counts and drinkers until the reveal', () => {
    const d = new Driver(majority, cast(4))
    d.choose('p1', 'a')
    const view = d.tv() as Question
    expect(view.reveal).toBeUndefined()
    expect(view.options[0].count).toBeUndefined()
    expect(view.answered).toEqual(['p1'])
  })

  it('asks all 10 questions in the locked order, then is done, ending every stage on time with no input', () => {
    const d = new Driver(majority, cast(4))
    expect(d.s.rounds).toHaveLength(10)
    expect(d.s.rounds.map((r) => r.options.map((o) => o.label))).toEqual(MAJORITY.map((q) => [q.a, q.b]))
    d.run(10 * (15000 + 6000) - 250)
    expect(d.done).toBe(false)
    d.run(250)
    expect(d.done).toBe(true)
    expect(d.points()).toEqual({})
  })
})

describe('tradition, the warmup', () => {
  it('shows the right country, gives no points and no drinks', () => {
    const d = new Driver(tradition, cast(3))
    const round = d.s.rounds[0]
    const wrong = round.options.find((o) => o.id !== round.correct)!.id
    d.choose('p1', round.correct!)
    d.choose('p2', wrong)
    d.advance(60000)
    expect(d.points()).toEqual({})
    const view = d.tv() as Question
    expect(view.reveal?.drinks).toEqual([])
    expect(view.reveal?.note).toBe(round.note)
    expect(view.reveal?.silent).toEqual(['p3'])
    expect(view.options.filter((o) => o.correct).map((o) => o.id)).toEqual([round.correct])
  })

  it('waits a minute for every phone on the first question, also a disconnected one', () => {
    const players = cast(3)
    players[2].connected = false
    const d = new Driver(tradition, players)
    d.choose('p1', d.s.rounds[0].correct!)
    d.choose('p2', d.s.rounds[0].correct!)
    d.run(59000)
    expect(d.s.stage).toBe('answer')
    d.choose('p3', d.s.rounds[0].correct!)
    expect(d.s.stage).toBe('reveal')
    expect((d.tv() as Question).reveal?.silent).toEqual([])

    // From the second question on, a disconnected phone holds nobody up.
    d.run(7000)
    expect(d.s.index).toBe(1)
    d.choose('p1', d.s.rounds[1].correct!)
    d.choose('p2', d.s.rounds[1].correct!)
    expect(d.s.stage).toBe('reveal')
  })

  it('asks all 10 customs once, each with four countries including the right one', () => {
    const d = new Driver(tradition, cast(2))
    expect(d.s.rounds).toHaveLength(10)
    expect(new Set(d.s.rounds.map((r) => r.prompt)).size).toBe(10)
    for (const round of d.s.rounds) {
      expect(round.options).toHaveLength(4)
      expect(round.options.some((o) => o.id === round.correct)).toBe(true)
    }
  })
})

describe('barbook', () => {
  it('a right answer scores 1; the wrong and the silent drink', () => {
    const d = new Driver(barbook, cast(3))
    const right = d.s.rounds[0].correct!
    d.choose('p1', right)
    d.choose('p2', right === 'bar' ? 'book' : 'bar')
    d.advance(10000)
    expect(d.points()).toEqual({ p1: 1 })
    expect((d.tv() as Question).reveal?.drinks).toEqual(['p2', 'p3'])
  })

  it('asks every name once, never more than three of a kind in a row', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const { rounds } = new Driver(barbook, cast(2), seed).s
      expect(new Set(rounds.map((r) => r.prompt)).size).toBe(BAR_BOOK.length)
      expect(rounds.map((r) => r.correct![1]).join('')).not.toMatch(/(.)\1{3}/)
    }
  })

  it('shows the picture only with the answer', () => {
    const d = new Driver(barbook, cast(2))
    const asked = d.tv() as Question
    expect(asked.picture).toBeUndefined()
    expect(JSON.stringify(asked)).not.toContain(d.s.rounds[0].revealPicture)
    d.advance(10000)
    expect((d.tv() as Question).reveal?.picture).toBe(d.s.rounds[0].revealPicture)
  })
})

describe('furniture', () => {
  it('does not start without photos and asks only about items that have one', () => {
    expect(startOrNull(furniture, cast(2))).toBeNull()
    const d = new Driver(furniture, cast(2), 1, ['felix', 'miley'])
    expect(d.s.rounds.map((r) => r.picture).sort()).toEqual(['felix', 'miley'])
    expect((d.tv() as Question).picture).toBe(d.s.rounds[0].picture)
  })

  it('a right name scores 1, a wrong one nothing, and nobody drinks', () => {
    const d = new Driver(furniture, cast(2), 1, ['chandler'])
    d.choose('p1', 'Chandler')
    d.choose('p2', d.s.rounds[0].options.find((o) => o.id !== 'Chandler')!.id)
    expect(d.points()).toEqual({ p1: 1 })
    expect((d.tv() as Question).reveal?.drinks).toEqual([])
  })

  it('mixes the extra names into the wrong answers sometimes, always with four different options', () => {
    const base = FURNITURE.find((f) => f.id === 'chandler')!
    let mixed = 0
    for (let seed = 1; seed <= 100; seed++) {
      const names = new Driver(furniture, cast(2), seed, ['chandler']).s.rounds[0].options.map((o) => o.id)
      expect(new Set(names).size).toBe(4)
      expect(names).toContain('Chandler')
      const extra = names.filter((n) => n !== 'Chandler' && !base.wrong.includes(n))
      expect(extra.every((n) => EXTRA_NAMES.includes(n))).toBe(true)
      if (extra.length) mixed++
    }
    expect(mixed).toBeGreaterThan(30)
    expect(mixed).toBeLessThan(70)
  })

  it('never repeats a name among the four options, for any item', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const r of new Driver(furniture, cast(2), seed, FURNITURE.map((f) => f.id)).s.rounds) {
        expect(new Set(r.options.map((o) => o.id)).size).toBe(4)
        expect(r.options.some((o) => o.id === r.correct)).toBe(true)
      }
    }
  })

  it('never asks for the same name twice in a row', () => {
    const all = FURNITURE.map((f) => f.id)
    const named = FURNITURE.filter((f) => EXTRA_NAMES.includes(f.name)).map((f) => f.id)
    for (const photos of [all, named]) {
      for (let seed = 1; seed <= 500; seed++) {
        const answers = new Driver(furniture, cast(2), seed, photos).s.rounds.map((r) => r.correct)
        expect(answers).toHaveLength(photos.length)
        expect(answers.some((a, i) => i > 0 && a === answers[i - 1])).toBe(false)
      }
    }
  })

  it('still runs when only two items with the same name have photos', () => {
    expect(new Driver(furniture, cast(2), 1, ['anna-chair', 'anna-armchair']).s.rounds).toHaveLength(2)
  })

  it('matches photo files to items by name', () => {
    expect(itemOf('felix.jpg')).toBe('felix')
    expect(itemOf('saint.jpg')).toBe('saint')
    expect(new Set(PICTURE_IDS).size).toBe(PICTURE_IDS.length)
    expect(itemOf('Felix.JPEG')).toBe('felix')
    expect(itemOf('holiday.jpg')).toBeNull()
    expect(itemOf('felix.txt')).toBeNull()
  })
})

describe('court', () => {
  // cast(4): d1 = p1 + p2, d2 = p3 + p4. First turn: p1 answers, p2 predicts.
  it('match: the couple gets 2 each, match-bettors 1, no-match bettors drink', () => {
    const d = new Driver(court, cast(4))
    expect((d.tv() as Court).subject).toBe('p1')
    d.choose('p1', 'o2')
    d.choose('p2', 'o2')
    d.choose('p3', 'match')
    d.choose('p4', 'nomatch')
    expect(d.points()).toEqual({ p1: 2, p2: 2, p3: 1 })
    const view = d.tv() as Court
    expect(view.reveal).toMatchObject({ match: true, drinks: ['p4'] })
    expect(view.reveal?.answer).toBe(view.options[2].label)
  })

  it('mismatch: the couple drinks, no-match bettors score 1', () => {
    const d = new Driver(court, cast(4))
    d.choose('p1', 'o0')
    d.choose('p2', 'o1')
    d.choose('p3', 'match')
    d.choose('p4', 'nomatch')
    expect(d.points()).toEqual({ p4: 1 })
    expect((d.tv() as Court).reveal).toMatchObject({ match: false, drinks: ['p1', 'p2', 'p3'] })
  })

  it('a silent partner is a mismatch', () => {
    const d = new Driver(court, cast(4))
    d.choose('p1', 'o0')
    d.advance(20000)
    expect((d.tv() as Court).reveal).toMatchObject({ match: false, prediction: null, drinks: ['p1', 'p2'] })
  })

  it('asks each couple twice with the roles swapped', () => {
    const d = new Driver(court, cast(4))
    expect(d.s.turns.map((t) => `${t.subject}>${t.partner}`)).toEqual(['p1>p2', 'p3>p4', 'p2>p1', 'p4>p3'])
    expect(new Set(d.s.turns.map((t) => t.prompt)).size).toBe(4)
    expect(d.s.turns[0].prompt).toContain('Player 1')
  })

  it('the couple cannot bet and bettors cannot answer', () => {
    const d = new Driver(court, cast(4))
    d.input('p1', { kind: 'choice', id: 'court:0', option: 'match' })
    d.input('p3', { kind: 'choice', id: 'court:0', option: 'o1' })
    d.input('p2', { kind: 'choice', id: 'court:0', option: 'o9' })
    expect(d.s.answers).toEqual({})
  })

  it('cannot start without a two-person delegation; a single player only bets', () => {
    const singles = cast(2)
    singles[1].delegationId = 'd9'
    expect(startOrNull(court, singles)).toBeNull()
    const d = new Driver(court, cast(3)) // p3 alone in d2
    expect(d.s.turns).toHaveLength(2)
    expect(d.screen('p3')).toMatchObject({ kind: 'choice', options: [{ id: 'match' }, { id: 'nomatch' }] })
  })

  it('finishes on the clock with no input', () => {
    const d = new Driver(court, cast(8))
    d.run(8 * (20000 + 8000))
    expect(d.done).toBe(true)
  })
})

describe('content', () => {
  it('has enough items with unique ids', () => {
    expect(MAJORITY).toHaveLength(10)
    expect(COURT.length).toBeGreaterThanOrEqual(24)
    expect(TRADITIONS).toHaveLength(10)
    for (const bank of [MAJORITY, COURT, TRADITIONS]) {
      expect(new Set(bank.map((x) => x.id)).size).toBe(bank.length)
    }
  })

  it('bars, books and furniture have unique names, sources and four distinct options', () => {
    for (const bank of [BAR_BOOK, FURNITURE]) {
      expect(new Set(bank.map((x) => x.id)).size).toBe(bank.length)
      for (const x of bank) expect(x.source).toMatch(/^https:\/\//)
    }
    expect(new Set(BAR_BOOK.map((x) => x.name)).size).toBe(BAR_BOOK.length)
    for (const f of FURNITURE) expect(new Set([f.name, ...f.wrong]).size).toBe(4)
  })

  it('court prompts name the partner and offer four distinct options', () => {
    for (const q of COURT) {
      expect(q.prompt).toContain('{name}')
      expect(new Set(q.options).size).toBe(4)
    }
  })

  it('every tradition has a source and three wrong countries that differ from the right one', () => {
    for (const t of TRADITIONS) {
      expect(t.source).toMatch(/^https:\/\//)
      expect(t.verified).toBe(true)
      expect(new Set([t.country, ...t.wrong]).size).toBe(4)
      expect(t.fact.length).toBeGreaterThan(10)
    }
  })
})
