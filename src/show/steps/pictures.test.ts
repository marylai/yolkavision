import { describe, expect, it } from 'vitest'
import { SELFIE_ORDERS } from '../content/selfieOrders'
import type { TvView } from '../types'
import { portraits } from './portraits'
import { selfies } from './selfies'
import { cast, Driver, startOrNull } from './testkit'

type Gallery = Extract<TvView, { kind: 'gallery' }>
type Portrait = Extract<TvView, { kind: 'portrait' }>

/** The ballot option that stands for `owner`'s picture on this voter's phone. */
function optionFor(d: Driver<any>, voter: string, owner: string): string {
  const index = (d.s.gallery as string[]).indexOf(owner)
  const screen = d.screen(voter)
  if (screen.kind !== 'choice') throw new Error('no ballot')
  const id = `n${index}`
  if (!screen.options.some((o) => o.id === id)) throw new Error(`${voter} cannot vote for ${owner}`)
  return id
}

describe('selfies', () => {
  function shot(n = 4) {
    const d = new Driver(selfies, cast(n))
    for (let i = 1; i <= n; i++) d.send(`p${i}`, `photo-${i}`)
    return d
  }

  it('gives one point per vote received and nobody drinks', () => {
    const d = shot()
    expect(d.s.stage).toBe('vote') // all four sent, no waiting
    d.choose('p1', optionFor(d, 'p1', 'p2'))
    d.choose('p3', optionFor(d, 'p3', 'p2'))
    d.choose('p4', optionFor(d, 'p4', 'p1'))
    d.choose('p2', optionFor(d, 'p2', 'p1'))
    expect(d.points()).toEqual({ p1: 2, p2: 2 })
    const view = d.tv() as Gallery
    expect(view.items.find((i) => i.owner === 'p2')?.votes).toBe(2)
  })

  it('does not offer your own photo and ignores a vote for it', () => {
    const d = shot()
    const own = `n${d.s.gallery.indexOf('p1')}`
    const screen = d.screen('p1')
    expect(screen.kind === 'choice' && screen.options.map((o) => o.id)).not.toContain(own)
    d.input('p1', { kind: 'choice', id: 'selfies:0:vote', option: own })
    expect(d.s.votes).toEqual({})
  })

  it('hides owners until the reveal', () => {
    const d = shot()
    expect((d.tv() as Gallery).items.every((i) => i.owner === undefined)).toBe(true)
  })

  it('skips the vote when fewer than 2 photos arrive', () => {
    const d = new Driver(selfies, cast(4))
    d.send('p1', 'only')
    d.run(30000)
    expect(d.s.stage).toBe('shoot')
    expect(d.s.index).toBe(1)
  })

  it('ignores a photo that arrives after the shoot stage', () => {
    const d = shot(3)
    d.input('p1', { kind: 'media', id: 'selfies:0', media: 'late' })
    expect(d.s.photos.p1).toBe('photo-1')
  })

  it('asks every order in the written sequence and ends on the clock with no input', () => {
    const d = new Driver(selfies, cast(4))
    expect(d.s.orders).toEqual(SELFIE_ORDERS)
    d.run(4 * 30000)
    expect(d.done).toBe(true)
    expect(SELFIE_ORDERS).toHaveLength(4)
  })
})

describe('portraits', () => {
  it('nobody draws themselves, for 2, 4, 7 and 8 players', () => {
    for (const n of [2, 4, 7, 8]) {
      for (let seed = 1; seed <= 30; seed++) {
        const d = new Driver(portraits, cast(n), seed)
        const artists = Object.keys(d.s.subjectOf)
        expect(artists).toHaveLength(n)
        for (const artist of artists) expect(d.s.subjectOf[artist]).not.toBe(artist)
        expect(new Set(Object.values(d.s.subjectOf)).size).toBe(n)
      }
    }
  })

  function drawn(n = 4) {
    const d = new Driver(portraits, cast(n))
    for (let i = 1; i <= n; i++) d.send(`p${i}`, `drawing-${i}`)
    return d
  }

  it('a right guess gives the guesser 1 and the artist 1 per right guess', () => {
    const d = drawn()
    expect(d.s.stage).toBe('guess')
    const artist = d.s.gallery[0]
    const subject = d.s.subjectOf[artist]
    const guessers = d.players.map((p) => p.pid).filter((p) => p !== artist)
    const wrong = d.players.map((p) => p.pid).find((p) => p !== subject)!
    d.choose(guessers[0], subject)
    d.choose(guessers[1], subject)
    d.choose(guessers[2], wrong)
    expect(d.s.stage).toBe('reveal')
    const points = d.points()
    expect(points[artist]).toBe(2 + (guessers.slice(0, 2).includes(artist) ? 1 : 0))
    expect(points[guessers[0]]).toBeGreaterThanOrEqual(1)
    expect(points[guessers[2]] ?? 0).toBe(0)
    const view = d.tv() as Portrait
    expect(view.reveal).toEqual({ subject, artist, right: [guessers[0], guessers[1]] })
  })

  it('the artist cannot guess their own portrait', () => {
    const d = drawn()
    const artist = d.s.gallery[0]
    expect(d.screen(artist).kind).toBe('wait')
    d.input(artist, { kind: 'choice', id: 'portraits:g0', option: d.s.subjectOf[artist] })
    expect(d.s.guesses).toEqual({})
  })

  it('the best portrait gets 2 and ties share', () => {
    const d = drawn()
    d.run(4 * (15000 + 6000)) // nobody guesses
    expect(d.s.stage).toBe('vote')
    const [a, b, c, e] = d.s.gallery
    d.choose(a, optionFor(d, a, b))
    d.choose(b, optionFor(d, b, a))
    d.choose(c, optionFor(d, c, a))
    d.choose(e, optionFor(d, e, b))
    expect(d.points()).toEqual({ [a]: 2, [b]: 2 })
    const view = d.tv() as Gallery
    expect(view.items.map((i) => i.votes)).toEqual([2, 2, 0, 0])
  })

  it('a player without a drawing has no portrait and the step still finishes', () => {
    const d = new Driver(portraits, cast(4))
    d.send('p1', 'a')
    d.send('p2', 'b')
    d.run(45000)
    expect(d.s.gallery.sort()).toEqual(['p1', 'p2'])
    d.run(2 * (15000 + 6000) + 20000 + 6000)
    expect(d.done).toBe(true)
  })

  it('ends at once when nobody draws, and skips the vote for a single portrait', () => {
    const none = new Driver(portraits, cast(3))
    none.run(45000)
    expect(none.done).toBe(true)
    const one = new Driver(portraits, cast(3))
    one.send('p1', 'a')
    one.run(45000 + 15000 + 6000)
    expect(one.done).toBe(true)
  })

  it('cannot start with one player', () => {
    expect(startOrNull(portraits, cast(1))).toBeNull()
  })
})
