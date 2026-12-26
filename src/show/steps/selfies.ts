import { SELFIE_ORDERS } from '../content/selfieOrders'
import { pick, shuffle } from '../random'
import { addPoints } from '../scores'
import type { MediaId, PhoneScreen, Pid, Staged, StepModule } from '../types'
import { allIn, connectedPids, LOOK_AT_TV, msLeft } from './common'

// Selfie Orders: everyone takes a selfie to order, the table votes for
// the best one. A dry round: one point per vote, no drinks.

const SHOOT_MS = 30000
const VOTE_MS = 20000
const REVEAL_MS = 6000
const ORDERS = 3

export interface SelfiesState extends Staged {
  stage: 'shoot' | 'vote' | 'reveal' | 'end'
  orders: string[]
  index: number
  photos: Record<Pid, MediaId>
  /** Owners in the order their photos hang on the TV. Empty until the vote. */
  gallery: Pid[]
  /** voter → owner */
  votes: Record<Pid, Pid>
  earned: Record<Pid, number>
}

function nextOrder(s: SelfiesState, now: number): SelfiesState {
  if (s.index + 1 >= s.orders.length) return { ...s, stage: 'end' }
  return { ...s, stage: 'shoot', deadline: now + SHOOT_MS, index: s.index + 1, photos: {}, gallery: [], votes: {} }
}

/** The photos this voter may pick: everyone's but their own. */
function ballot(s: SelfiesState, voter: Pid): { id: string; label: string }[] {
  return s.gallery.map((owner, i) => ({ owner, id: `n${i}`, label: `Photo ${i + 1}` })).filter((o) => o.owner !== voter)
}

export const selfies: StepModule<SelfiesState> = {
  id: 'selfies',

  start(ctx) {
    if (ctx.players.length < 2) return null
    return {
      stage: 'shoot',
      deadline: ctx.now + SHOOT_MS,
      orders: pick(SELFIE_ORDERS, ORDERS, ctx.rng),
      index: 0,
      photos: {},
      gallery: [],
      votes: {},
      earned: {},
    }
  },

  screenFor(s, pid, ctx): PhoneScreen {
    if (s.stage === 'shoot') {
      return { kind: 'photo', id: `selfies:${s.index}`, prompt: s.orders[s.index], msLeft: msLeft(s, ctx), sent: pid in s.photos }
    }
    if (s.stage === 'vote') {
      const options = ballot(s, pid).map(({ id, label }) => ({ id, label }))
      const picked = s.votes[pid] ? `n${s.gallery.indexOf(s.votes[pid])}` : null
      return { kind: 'choice', id: `selfies:${s.index}:vote`, prompt: 'Which photo wins?', options, msLeft: msLeft(s, ctx), picked }
    }
    return LOOK_AT_TV
  },

  onInput(s, pid, input, ctx) {
    if (s.stage === 'shoot' && input.kind === 'media' && input.id === `selfies:${s.index}`) {
      // A retake replaces the earlier photo.
      const photos = { ...s.photos, [pid]: input.media }
      return { ...s, photos, deadline: allIn(connectedPids(ctx), photos) ? ctx.now : s.deadline }
    }
    if (s.stage === 'vote' && input.kind === 'choice' && input.id === `selfies:${s.index}:vote`) {
      if (pid in s.votes) return s
      const owner = s.gallery[Number(input.option.slice(1))]
      if (!/^n\d+$/.test(input.option) || !owner || owner === pid) return s
      const votes = { ...s.votes, [pid]: owner }
      return { ...s, votes, deadline: allIn(connectedPids(ctx), votes) ? ctx.now : s.deadline }
    }
    return s
  },

  onTick(s, ctx) {
    if (s.stage === 'end' || ctx.now < s.deadline) return s
    if (s.stage === 'shoot') {
      const owners = Object.keys(s.photos)
      if (owners.length < 2) return nextOrder(s, ctx.now) // nothing to vote on
      return { ...s, stage: 'vote', deadline: ctx.now + VOTE_MS, gallery: shuffle(owners, ctx.rng) }
    }
    if (s.stage === 'vote') {
      const earned = { ...s.earned }
      for (const owner of Object.values(s.votes)) addPoints(earned, owner, 1)
      return { ...s, stage: 'reveal', deadline: ctx.now + REVEAL_MS, earned }
    }
    return nextOrder(s, ctx.now)
  },

  done: (s) => s.stage === 'end',

  points: (s) => s.earned,

  tv(s, ctx) {
    const title = `Selfie Orders · ${s.index + 1} of ${s.orders.length}`
    const prompt = s.orders[s.index]
    if (s.stage === 'shoot' || s.stage === 'end') {
      return { kind: 'collect', title, prompt, msLeft: msLeft(s, ctx), done: Object.keys(s.photos) }
    }
    const revealed = s.stage === 'reveal'
    return {
      kind: 'gallery',
      title,
      prompt,
      items: s.gallery.map((owner) => ({
        media: s.photos[owner],
        ...(revealed ? { owner, votes: Object.values(s.votes).filter((o) => o === owner).length } : {}),
      })),
      msLeft: msLeft(s, ctx),
      answered: Object.keys(s.votes),
    }
  },
}
