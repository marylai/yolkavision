import { INTROS, type Intro } from './content/intros'
import { seeded } from './random'
import { totalsOf } from './scores'
import { allIn, connectedPids } from './steps/common'
import { STEPS } from './steps/index'
import type { Ctx, Delegation, MediaId, PhoneInput, PhoneScreen, Pid, Player, Rng, Staged, StepId, StepModule, TvView } from './types'

// The show as a pure state machine. The TV shell feeds it events and
// draws what it returns. Nothing here touches the DOM, the network or
// the wall clock.

export const SCRIPT: StepId[] = [
  'tradition',
  'majority',
  'selfies',
  'snowstorm',
  'barbook',
  'shake',
  'furniture',
  'snowstorm',
  'charades',
  'snowstorm',
  'memory',
  'ceremony',
]

export type StepState = Staged & Record<string, unknown>

export interface ShowState {
  version: 2
  room: string
  seed: number
  /** Where the random sequence stands; see random.ts. */
  rngState: number
  phase: 'lobby' | 'playing' | 'done'
  players: Record<Pid, Player>
  order: Pid[]
  delegations: Record<string, Delegation>
  delegationCount: number
  remotePid: Pid | null
  /** Index into the script while playing. */
  cursor: number
  step: StepState | null
  /** The rules slide is up, and these players tapped Ready. null while a game runs. */
  intro: Record<Pid, true> | null
  clock: number
  paused: boolean
  /** Quiz items whose picture is loaded on the TV. */
  photos: string[]
}

export type DelegationChoice = { id: string } | { name: string; flag: string }

export type ShowEvent =
  | { type: 'join'; pid: Pid }
  | { type: 'profile'; pid: Pid; name?: string; selfie?: MediaId; motion?: boolean; delegation?: DelegationChoice }
  | { type: 'connection'; pid: Pid; connected: boolean }
  | { type: 'remote'; pid: Pid | null }
  | { type: 'start' }
  | { type: 'input'; pid: Pid; input: PhoneInput }
  | { type: 'tick'; elapsedMs: number }
  | { type: 'skip' }
  | { type: 'skipGame' }
  | { type: 'photos'; ids: string[] }
  | { type: 'pause' }
  | { type: 'resume' }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Registry = Partial<Record<StepId, StepModule<any>>>
let registry: Registry = STEPS
let script: StepId[] = SCRIPT
let intros: Partial<Record<StepId, Intro>> = INTROS

/** Test hook: runs `fn` with another set of steps and another script, without rules slides unless given. */
export function withSteps<T>(steps: Registry, order: StepId[], fn: () => T, slides: Partial<Record<StepId, Intro>> = {}): T {
  const before = { registry, script, intros }
  registry = steps
  script = order
  intros = slides
  try {
    return fn()
  } finally {
    registry = before.registry
    script = before.script
    intros = before.intros
  }
}

export function newShow(room: string, seed: number): ShowState {
  return {
    version: 2,
    room,
    seed,
    rngState: seed >>> 0,
    phase: 'lobby',
    players: {},
    order: [],
    delegations: {},
    delegationCount: 0,
    remotePid: null,
    cursor: -1,
    step: null,
    intro: null,
    clock: 0,
    paused: false,
    photos: [],
  }
}

const NO_RANDOM: Rng = () => {
  throw new Error('screens and views must not use randomness')
}

function ctxOf(state: ShowState, rng: Rng): Ctx {
  return {
    players: state.order.map((pid) => state.players[pid]),
    delegations: Object.values(state.delegations),
    now: state.clock,
    rng,
    photos: state.photos ?? [],
  }
}

function currentModule(state: ShowState): StepModule<StepState> | null {
  if (state.phase !== 'playing' || !state.step) return null
  return registry[script[state.cursor]] ?? null
}

export function reduce(state: ShowState, event: ShowEvent): ShowState {
  const rng = seeded(state.rngState)
  const next = apply(state, event, rng.next)
  const rngState = rng.state()
  return rngState === next.rngState ? next : { ...next, rngState }
}

function setPlayer(state: ShowState, player: Player): ShowState {
  return { ...state, players: { ...state.players, [player.pid]: player } }
}

function apply(state: ShowState, event: ShowEvent, rng: Rng): ShowState {
  switch (event.type) {
    case 'join': {
      if (state.players[event.pid]) return state
      if (state.phase !== 'lobby') return state // the room is locked once the show starts
      const player: Player = {
        pid: event.pid,
        name: '',
        delegationId: null,
        selfie: null,
        motion: false,
        connected: true,
        score: 0,
      }
      return { ...setPlayer(state, player), order: [...state.order, event.pid] }
    }

    case 'profile':
      return applyProfile(state, event)

    case 'connection': {
      const player = state.players[event.pid]
      if (!player || player.connected === event.connected) return state
      return setPlayer(state, { ...player, connected: event.connected })
    }

    case 'remote':
      if (event.pid !== null && !state.players[event.pid]) return state
      return { ...state, remotePid: event.pid }

    case 'start':
      return applyStart(state, rng)

    case 'input': {
      const mod = currentModule(state)
      if (!mod || !state.step || !state.players[event.pid]) return state
      // A pause stops the taps too. A photo already on its way still counts.
      if (state.paused && event.input.kind !== 'media') return state
      if (state.intro) {
        const { input } = event
        if (input.kind !== 'choice' || input.id !== introId(state) || input.option !== 'ready' || state.intro[event.pid]) return state
        return settle({ ...state, intro: { ...state.intro, [event.pid]: true } }, rng)
      }
      const step = mod.onInput(state.step, event.pid, event.input, ctxOf(state, rng))
      return settle(step === state.step ? state : { ...state, step }, rng)
    }

    case 'tick': {
      if (state.phase !== 'playing' || state.paused) return state
      return settle({ ...state, clock: state.clock + Math.max(0, event.elapsedMs) }, rng)
    }

    case 'skip': {
      if (state.phase !== 'playing' || !state.step) return state
      if (state.intro) return settle(begin(state, rng), rng)
      return settle({ ...state, step: { ...state.step, deadline: state.clock } }, rng)
    }

    case 'skipGame': {
      const mod = currentModule(state)
      if (!mod || !state.step) return state
      return settle(finish(state, mod, rng), rng)
    }

    case 'photos':
      return { ...state, photos: event.ids }

    case 'pause':
      return state.phase === 'playing' && !state.paused ? { ...state, paused: true } : state

    case 'resume':
      return state.paused ? { ...state, paused: false } : state
  }
}

function applyProfile(state: ShowState, event: Extract<ShowEvent, { type: 'profile' }>): ShowState {
  const before = state.players[event.pid]
  if (!before) return state
  let player = { ...before }
  let next = state

  // A phone can lose and regain its sensors or retake its selfie at any time.
  if (event.motion !== undefined) player.motion = event.motion
  if (event.selfie !== undefined) player.selfie = event.selfie

  if (state.phase === 'lobby') {
    if (event.name !== undefined) {
      const name = event.name.trim().slice(0, 16)
      if (name) player.name = name
    }
    const choice = event.delegation
    if (choice && 'id' in choice) {
      const members = state.order.filter((pid) => pid !== event.pid && state.players[pid].delegationId === choice.id)
      if (state.delegations[choice.id] && members.length < 2) player.delegationId = choice.id
    } else if (choice) {
      const name = choice.name.trim().slice(0, 20)
      if (name) {
        const id = `d${state.delegationCount + 1}`
        next = {
          ...next,
          delegationCount: state.delegationCount + 1,
          delegations: { ...state.delegations, [id]: { id, name, flag: choice.flag.slice(0, 8) || '⭐' } },
        }
        player.delegationId = id
      }
    }
  }
  return setPlayer(next, player)
}

function applyStart(state: ShowState, rng: Rng): ShowState {
  if (state.phase !== 'lobby') return state
  const named = state.order.filter((pid) => state.players[pid].name)
  if (named.length < 2) return state

  // Phones that scanned the code but never typed a name are dropped.
  const players: Record<Pid, Player> = {}
  const delegations = { ...state.delegations }
  let count = state.delegationCount
  for (const pid of named) {
    let player = state.players[pid]
    if (!player.delegationId) {
      count++
      const id = `d${count}`
      delegations[id] = { id, name: player.name, flag: '⭐' }
      player = { ...player, delegationId: id }
    }
    players[pid] = player
  }
  const started: ShowState = {
    ...state,
    phase: 'playing',
    players,
    order: named,
    delegations,
    delegationCount: count,
    remotePid: state.remotePid && players[state.remotePid] ? state.remotePid : null,
    cursor: -1,
    step: null,
    intro: null,
    clock: 0,
    paused: false,
  }
  return advance(started, rng)
}

/** Moves to the next step that can run, or ends the show. */
function advance(state: ShowState, rng: Rng): ShowState {
  let cursor = state.cursor
  for (;;) {
    cursor++
    if (cursor >= script.length) return { ...state, cursor, step: null, phase: 'done' }
    const mod = registry[script[cursor]]
    if (!mod) continue
    const step = mod.start(ctxOf({ ...state, cursor }, rng)) as StepState | null
    if (step) return { ...state, cursor, step, intro: intros[script[cursor]] ? {} : null }
  }
}

const introId = (state: ShowState) => `intro:${state.cursor}`

/** Takes the rules slide down and starts the game on a fresh clock. */
function begin(state: ShowState, rng: Rng): ShowState {
  const step = (registry[script[state.cursor]]?.start(ctxOf(state, rng)) ?? null) as StepState | null
  // Phones may have left while the slide was up, and the game can no longer run.
  return step ? { ...state, step, intro: null } : advance({ ...state, intro: null }, rng)
}

/** Adds the points of the current game and moves on. */
function finish(state: ShowState, mod: StepModule<StepState>, rng: Rng): ShowState {
  const players = { ...state.players }
  for (const [pid, n] of Object.entries(mod.points(state.step!, ctxOf(state, rng)))) {
    if (players[pid]) players[pid] = { ...players[pid], score: players[pid].score + n }
  }
  return advance({ ...state, players }, rng)
}

/** Lets the current step react to the clock, and finishes steps that are done. */
function settle(state: ShowState, rng: Rng): ShowState {
  let s = state
  for (let guard = 0; guard < 100; guard++) {
    const mod = currentModule(s)
    if (!mod || !s.step) return s
    if (s.intro) {
      if (!allIn(connectedPids(ctxOf(s, rng)), s.intro)) return s
      s = begin(s, rng)
      continue
    }
    const step = mod.onTick(s.step, ctxOf(s, rng))
    if (step !== s.step) s = { ...s, step }
    if (!mod.done(step)) return s

    s = finish(s, mod, rng)
  }
  return s
}

export function screenFor(state: ShowState, pid: Pid): PhoneScreen {
  if (state.phase === 'lobby') return { kind: 'wait', text: 'Waiting for the show to start.' }
  if (state.phase === 'done') return { kind: 'wait', text: 'The show is over. Happy New Year!' }
  const mod = currentModule(state)
  if (!mod || !state.step || !state.players[pid]) return { kind: 'wait', text: 'Look at the TV.' }
  const intro = state.intro && intros[script[state.cursor]]
  if (state.intro && intro) {
    const ready = state.intro[pid] === true
    const note = ready ? 'Waiting for the others.' : 'Read the rules on the TV. The game starts when everyone is ready.'
    return { kind: 'choice', id: introId(state), prompt: intro.title, note, options: [{ id: 'ready', label: 'Ready' }], msLeft: 0, picked: ready ? 'ready' : null }
  }
  return mod.screenFor(state.step, pid, ctxOf(state, NO_RANDOM))
}

export function tvView(state: ShowState): TvView | { kind: 'lobby' } | { kind: 'done' } {
  if (state.phase === 'lobby') return { kind: 'lobby' }
  const mod = currentModule(state)
  if (state.phase === 'done' || !mod || !state.step) return { kind: 'done' }
  const intro = state.intro && intros[script[state.cursor]]
  if (state.intro && intro) {
    const games = script.filter((id) => intros[id])
    return { kind: 'intro', ...intro, index: games.indexOf(script[state.cursor]) + 1, of: games.length, ready: Object.keys(state.intro) }
  }
  return mod.tv(state.step, ctxOf(state, NO_RANDOM))
}

export function currentStepId(state: ShowState): StepId | null {
  return state.phase === 'playing' && state.step ? script[state.cursor] : null
}

export function delegationTotals(state: ShowState): { delegationId: string; points: number }[] {
  return totalsOf(
    state.order.map((pid) => state.players[pid]),
    Object.values(state.delegations),
  )
}
