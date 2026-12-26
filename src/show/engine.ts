import { seeded } from './random'
import { totalsOf } from './scores'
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
  'freeze',
  'charades',
  'snowstorm',
  'memory',
  'ceremony',
]

export type StepState = Staged & Record<string, unknown>

export interface ShowState {
  version: 1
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
  | { type: 'photos'; ids: string[] }
  | { type: 'pause' }
  | { type: 'resume' }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Registry = Partial<Record<StepId, StepModule<any>>>
let registry: Registry = STEPS
let script: StepId[] = SCRIPT

/** Test hook: runs `fn` with another set of steps and another script. */
export function withSteps<T>(steps: Registry, order: StepId[], fn: () => T): T {
  const before = { registry, script }
  registry = steps
  script = order
  try {
    return fn()
  } finally {
    registry = before.registry
    script = before.script
  }
}

export function newShow(room: string, seed: number): ShowState {
  return {
    version: 1,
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
      const step = mod.onInput(state.step, event.pid, event.input, ctxOf(state, rng))
      return settle(step === state.step ? state : { ...state, step }, rng)
    }

    case 'tick': {
      if (state.phase !== 'playing' || state.paused) return state
      return settle({ ...state, clock: state.clock + Math.max(0, event.elapsedMs) }, rng)
    }

    case 'skip': {
      if (state.phase !== 'playing' || !state.step) return state
      return settle({ ...state, step: { ...state.step, deadline: state.clock } }, rng)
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
    if (step) return { ...state, cursor, step }
  }
}

/** Lets the current step react to the clock, and finishes steps that are done. */
function settle(state: ShowState, rng: Rng): ShowState {
  let s = state
  for (let guard = 0; guard < 100; guard++) {
    const mod = currentModule(s)
    if (!mod || !s.step) return s
    const step = mod.onTick(s.step, ctxOf(s, rng))
    if (step !== s.step) s = { ...s, step }
    if (!mod.done(step)) return s

    const points = mod.points(step, ctxOf(s, rng))
    const players = { ...s.players }
    for (const [pid, n] of Object.entries(points)) {
      if (players[pid]) players[pid] = { ...players[pid], score: players[pid].score + n }
    }
    s = advance({ ...s, players }, rng)
  }
  return s
}

export function screenFor(state: ShowState, pid: Pid): PhoneScreen {
  if (state.phase === 'lobby') return { kind: 'wait', text: 'Waiting for the show to start.' }
  if (state.phase === 'done') return { kind: 'wait', text: 'The show is over. Happy New Year!' }
  const mod = currentModule(state)
  if (!mod || !state.step || !state.players[pid]) return { kind: 'wait', text: 'Look at the TV.' }
  return mod.screenFor(state.step, pid, ctxOf(state, NO_RANDOM))
}

export function tvView(state: ShowState): TvView | { kind: 'lobby' } | { kind: 'done' } {
  if (state.phase === 'lobby') return { kind: 'lobby' }
  const mod = currentModule(state)
  if (state.phase === 'done' || !mod || !state.step) return { kind: 'done' }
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
