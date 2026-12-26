// Every type the show shares between the engine, the steps, the TV and
// the phones.

export type Pid = string
export type MediaId = string

export type StepId =
  | 'majority'
  | 'selfies'
  | 'court'
  | 'tradition'
  | 'barbook'
  | 'furniture'
  | 'freeze'
  | 'charades'
  | 'shake'
  | 'portraits'
  | 'memory'
  | 'snowstorm'
  | 'ceremony'

export interface Player {
  pid: Pid
  name: string
  delegationId: string | null
  selfie: MediaId | null
  /** The phone has motion sensors switched on. */
  motion: boolean
  connected: boolean
  score: number
}

export interface Delegation {
  id: string
  name: string
  flag: string
}

export type Rng = () => number

export interface Ctx {
  /** Players in the order they joined. */
  players: Player[]
  delegations: Delegation[]
  /** Show clock in milliseconds. It stands still while the show is paused. */
  now: number
  rng: Rng
  /** Quiz items whose picture is loaded on the TV. */
  photos: string[]
}

/** Every step state has a stage name and the show-clock time at which the stage ends. */
export interface Staged {
  stage: string
  deadline: number
}

export interface Option {
  id: string
  label: string
  /** Set when the option is a player, so the phone can show a face. */
  pid?: Pid
}

export type PhoneScreen =
  | { kind: 'wait'; text: string }
  | { kind: 'choice'; id: string; prompt: string; note?: string; options: Option[]; msLeft: number; picked: string | null }
  | { kind: 'draw'; id: string; prompt: string; msLeft: number; sent: boolean }
  | { kind: 'photo'; id: string; prompt: string; msLeft: number; sent: boolean }
  | { kind: 'motion'; id: string; mode: 'dance' | 'freeze' | 'shake'; text: string; msLeft: number }
  /** Tap the button until it is full. The phone counts and answers `full` once. */
  | { kind: 'tap'; id: string; text: string; taps: number; msLeft: number }

export type PhoneInput =
  | { kind: 'choice'; id: string; option: string }
  | { kind: 'media'; id: string; media: MediaId }
  | { kind: 'motion'; id: string; energy: number; faceDown: boolean }

export type TvView =
  | { kind: 'intro'; title: string; rules: string[]; drinks?: string; index: number; of: number; ready: Pid[] }
  | {
      kind: 'question'
      title: string
      prompt: string
      options: { id: string; label: string; count?: number; correct?: boolean }[]
      msLeft: number
      answered: Pid[]
      /** `silent`: in a phone check, the players whose phone sent nothing. */
      reveal?: { drinks: Pid[]; note?: string; picture?: string; silent?: Pid[] }
      /** A furniture item whose photo goes with the question. */
      picture?: string
    }
  | {
      kind: 'court'
      subject: Pid
      partner: Pid
      prompt: string
      options: { id: string; label: string }[]
      msLeft: number
      answered: Pid[]
      reveal?: { answer: string | null; prediction: string | null; match: boolean; drinks: Pid[] }
    }
  | { kind: 'collect'; title: string; prompt: string; msLeft: number; done: Pid[] }
  | {
      kind: 'gallery'
      title: string
      prompt: string
      items: { media: MediaId; owner?: Pid; votes?: number }[]
      msLeft: number
      answered: Pid[]
    }
  | {
      kind: 'portrait'
      index: number
      of: number
      media: MediaId
      msLeft: number
      answered: Pid[]
      reveal?: { subject: Pid; artist: Pid; right: Pid[] }
    }
  | {
      kind: 'freeze'
      stage: 'dance' | 'freeze' | 'verdict'
      round: number
      of: number
      moved: Pid[]
      lazy: Pid[]
      still: Pid[]
    }
  | {
      kind: 'shake'
      bottles: { delegationId: string; pressure: number; popOrder: number | null }[]
      msLeft: number
      final: boolean
    }
  | {
      kind: 'charades'
      stage: 'ready' | 'act' | 'audience' | 'judge' | 'reveal'
      round: number
      of: number
      explainer: Pid
      guesser: Pid
      msLeft: number
      reveal?: { activity: string; result: 'guesser' | 'audience' | 'nobody' }
    }
  | { kind: 'snowstorm'; done: Pid[]; msLeft: number; drinks: Pid[] | null }
  | { kind: 'ceremony'; rows: { delegationId: string; points: number }[]; revealed: number }

export interface StepModule<S extends Staged> {
  id: StepId
  /** null means the step cannot run with these players and is skipped. */
  start(ctx: Ctx): S | null
  screenFor(s: S, pid: Pid, ctx: Ctx): PhoneScreen
  onInput(s: S, pid: Pid, input: PhoneInput, ctx: Ctx): S
  /** Advances a stage whose deadline has passed. Returns the same object when nothing changed. */
  onTick(s: S, ctx: Ctx): S
  done(s: S): boolean
  /** Points earned in this step, applied once when the step is done. */
  points(s: S, ctx: Ctx): Record<Pid, number>
  tv(s: S, ctx: Ctx): TvView
}
