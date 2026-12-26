import { derangement, shuffle } from '../random'
import { addPoints } from '../scores'
import type { MediaId, PhoneScreen, Pid, Staged, StepModule } from '../types'
import { allIn, connectedPids, LOOK_AT_TV, msLeft, nameOf } from './common'

// Portrait Gallery: everyone draws a random other person. The TV hangs
// the portraits one by one and the table guesses who each one shows.
// Then a vote for the best portrait. A dry round.

const DRAW_MS = 45000
const GUESS_MS = 15000
const REVEAL_MS = 6000
const VOTE_MS = 20000

export interface PortraitsState extends Staged {
  stage: 'draw' | 'guess' | 'reveal' | 'vote' | 'results' | 'end'
  /** artist → the person they draw */
  subjectOf: Record<Pid, Pid>
  drawings: Record<Pid, MediaId>
  /** Artists in hanging order. Empty until drawing ends. */
  gallery: Pid[]
  index: number
  /** guesser → guessed player, for the portrait on show */
  guesses: Record<Pid, Pid>
  /** voter → artist */
  votes: Record<Pid, Pid>
  earned: Record<Pid, number>
}

const rightGuessers = (s: PortraitsState): Pid[] => {
  const subject = s.subjectOf[s.gallery[s.index]]
  return Object.keys(s.guesses).filter((pid) => s.guesses[pid] === subject)
}

export const portraits: StepModule<PortraitsState> = {
  id: 'portraits',

  start(ctx) {
    if (ctx.players.length < 2) return null
    const pairs = derangement(
      ctx.players.map((p) => p.pid),
      ctx.rng,
    )
    return {
      stage: 'draw',
      deadline: ctx.now + DRAW_MS,
      subjectOf: Object.fromEntries(pairs),
      drawings: {},
      gallery: [],
      index: 0,
      guesses: {},
      votes: {},
      earned: {},
    }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (s.stage === 'draw') {
      const subject = s.subjectOf[pid]
      if (!subject) return LOOK_AT_TV
      return { kind: 'draw', id: 'portraits:draw', prompt: `Draw ${nameOf(ctx, subject)}`, msLeft: msLeft(s, ctx), sent: pid in s.drawings }
    }
    if (s.stage === 'guess') {
      if (pid === s.gallery[s.index]) return { kind: 'wait', text: 'Your portrait is on the TV. Say nothing.' }
      return {
        kind: 'choice',
        id: `portraits:g${s.index}`,
        prompt: 'Who is this?',
        options: ctx.players.map((p) => ({ id: p.pid, label: p.name, pid: p.pid })),
        msLeft: msLeft(s, ctx),
        picked: s.guesses[pid] ?? null,
      }
    }
    if (s.stage === 'vote') {
      const options = s.gallery
        .map((artist, i) => ({ artist, id: `n${i}`, label: `Portrait ${i + 1}` }))
        .filter((o) => o.artist !== pid)
        .map(({ id, label }) => ({ id, label }))
      const picked = s.votes[pid] ? `n${s.gallery.indexOf(s.votes[pid])}` : null
      return { kind: 'choice', id: 'portraits:vote', prompt: 'Which portrait is the best?', options, msLeft: msLeft(s, ctx), picked }
    }
    return LOOK_AT_TV
  },

  onInput(s, pid, input, ctx) {
    if (s.stage === 'draw' && input.kind === 'media' && input.id === 'portraits:draw') {
      if (!s.subjectOf[pid] || pid in s.drawings) return s
      const drawings = { ...s.drawings, [pid]: input.media }
      return { ...s, drawings, deadline: allIn(connectedPids(ctx), drawings) ? ctx.now : s.deadline }
    }
    if (s.stage === 'guess' && input.kind === 'choice' && input.id === `portraits:g${s.index}`) {
      const artist = s.gallery[s.index]
      if (pid === artist || pid in s.guesses || !ctx.players.some((p) => p.pid === input.option)) return s
      const guesses = { ...s.guesses, [pid]: input.option }
      const waitingFor = connectedPids(ctx).filter((p) => p !== artist)
      return { ...s, guesses, deadline: allIn(waitingFor, guesses) ? ctx.now : s.deadline }
    }
    if (s.stage === 'vote' && input.kind === 'choice' && input.id === 'portraits:vote') {
      if (pid in s.votes || !/^n\d+$/.test(input.option)) return s
      const artist = s.gallery[Number(input.option.slice(1))]
      if (!artist || artist === pid) return s
      const votes = { ...s.votes, [pid]: artist }
      return { ...s, votes, deadline: allIn(connectedPids(ctx), votes) ? ctx.now : s.deadline }
    }
    return s
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    switch (s.stage) {
      case 'draw': {
        const gallery = shuffle(Object.keys(s.drawings), ctx.rng)
        if (gallery.length === 0) return { ...s, stage: 'end' }
        return { ...s, stage: 'guess', deadline: ctx.now + GUESS_MS, gallery, index: 0, guesses: {} }
      }
      case 'guess': {
        const earned = { ...s.earned }
        const right = rightGuessers(s)
        for (const pid of right) addPoints(earned, pid, 1)
        if (right.length > 0) addPoints(earned, s.gallery[s.index], right.length)
        return { ...s, stage: 'reveal', deadline: ctx.now + REVEAL_MS, earned }
      }
      case 'reveal':
        if (s.index + 1 < s.gallery.length) {
          return { ...s, stage: 'guess', deadline: ctx.now + GUESS_MS, index: s.index + 1, guesses: {} }
        }
        // One portrait cannot compete with itself.
        if (s.gallery.length < 2) return { ...s, stage: 'end' }
        return { ...s, stage: 'vote', deadline: ctx.now + VOTE_MS }
      case 'vote': {
        const earned = { ...s.earned }
        const tally = s.gallery.map((artist) => Object.values(s.votes).filter((v) => v === artist).length)
        const best = Math.max(...tally)
        if (best > 0) s.gallery.forEach((artist, i) => tally[i] === best && addPoints(earned, artist, 2))
        return { ...s, stage: 'results', deadline: ctx.now + REVEAL_MS, earned }
      }
      default:
        return { ...s, stage: 'end' }
    }
  },

  done: (s) => s.stage === 'end',

  points: (s) => s.earned,

  tv(s, ctx) {
    if (s.stage === 'draw' || s.gallery.length === 0) {
      return {
        kind: 'collect',
        title: 'Portrait Gallery',
        prompt: 'Draw the person named on your phone.',
        msLeft: msLeft(s, ctx),
        done: Object.keys(s.drawings),
      }
    }
    if (s.stage === 'guess' || s.stage === 'reveal') {
      const artist = s.gallery[s.index]
      return {
        kind: 'portrait',
        index: s.index + 1,
        of: s.gallery.length,
        media: s.drawings[artist],
        msLeft: msLeft(s, ctx),
        answered: Object.keys(s.guesses),
        ...(s.stage === 'reveal' ? { reveal: { subject: s.subjectOf[artist], artist, right: rightGuessers(s) } } : {}),
      }
    }
    const revealed = s.stage !== 'vote'
    return {
      kind: 'gallery',
      title: 'Portrait Gallery',
      prompt: revealed ? 'The best portrait' : 'Vote for the best portrait.',
      items: s.gallery.map((artist) => ({
        media: s.drawings[artist],
        ...(revealed ? { owner: artist, votes: Object.values(s.votes).filter((v) => v === artist).length } : {}),
      })),
      msLeft: msLeft(s, ctx),
      answered: Object.keys(s.votes),
    }
  },
}
