import type { PhoneInput, PhoneScreen, Pid, Rng } from './types'

/**
 * What a fake player does with the screen in front of them: a valid
 * input, or null when the screen asks for nothing more. Used by the
 * full-show test and by the TV's `?bots=N` development switch.
 */
export function botInput(screen: PhoneScreen, pid: Pid, rng: Rng): PhoneInput | null {
  switch (screen.kind) {
    case 'choice': {
      if (screen.picked !== null || screen.options.length === 0) return null
      const option = screen.options[Math.floor(rng() * screen.options.length)]
      return { kind: 'choice', id: screen.id, option: option.id }
    }
    case 'draw':
    case 'photo':
      return screen.sent ? null : { kind: 'media', id: screen.id, media: `bot:${pid}` }
    case 'motion':
      // Bots that reach a head keep the phone there most of the time.
      return { kind: 'motion', id: screen.id, energy: rng() * 6, faceDown: rng() < 0.85 }
    default:
      return null
  }
}
