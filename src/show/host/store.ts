import type { ShowState } from '../engine'

// The show state survives a reload of the TV page. Pictures do not:
// they live in memory only (see media.ts).

const KEY = 'yv-show'

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function saveShow(state: ShowState, box: Box = localStorage): void {
  try {
    box.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked: the show goes on without a safety net.
  }
}

/** The saved show for this room, or null when there is none or it cannot be read. */
export function loadShow(room: string, box: Box = localStorage): ShowState | null {
  try {
    const raw = box.getItem(KEY)
    if (!raw) return null
    const state = JSON.parse(raw) as ShowState
    if (state?.version !== 1 || state.room !== room || typeof state.players !== 'object') return null
    // Nobody is connected right after a reload; phones say hi again.
    for (const player of Object.values(state.players)) player.connected = false
    return state
  } catch {
    return null
  }
}

export function clearShow(box: Box = localStorage): void {
  box.removeItem(KEY)
}
