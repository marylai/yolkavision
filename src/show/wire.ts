import type { DelegationChoice } from './engine'
import type { PhoneScreen, Pid } from './types'

// What travels between the TV and the phones during the show.
// Action names stay under 12 bytes, a trystero limit.

export const WIRE = {
  hi: 'hi',
  profile: 'profile',
  screen: 'screen',
  input: 'input',
  media: 'media',
  got: 'got',
  remote: 'remote',
} as const

/** The show's rooms are kept apart from the Phone Lab's. */
export const showRoom = (code: string) => `show-${code}`

/** phone → every peer on connect; only the TV answers. */
export interface HiMsg {
  pid: Pid
}

/** phone → TV */
export interface ProfileMsg {
  name?: string
  motion?: boolean
  delegation?: DelegationChoice
}

/** TV → one phone, whenever that phone's screen changes. */
export interface ScreenMsg {
  phase: 'lobby' | 'playing' | 'done' | 'rejected'
  screen: PhoneScreen
  paused: boolean
  you: {
    name: string
    delegationId: string | null
    delegationName: string
    flag: string
    score: number
    remote: boolean
    motion: boolean
    hasSelfie: boolean
  } | null
}

/** phone → TV, from the phone that holds the remote. */
export interface RemoteMsg {
  action: 'next' | 'pause'
}

/** TV → phone: picture `n` arrived, and whether it was usable. */
export interface GotMsg {
  n: string
  ok: boolean
}

// Binary messages use the `media` action. A phone names each picture `n`.
// phone → TV: metadata { purpose: 'selfie' } or { purpose: 'step', id: <input id> }.
// TV → phone: a player's join selfie, metadata { pid }.
export type MediaMeta = { purpose: 'selfie'; n?: string } | { purpose: 'step'; id: string; n?: string } | { pid: Pid }
