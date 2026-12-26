import { magnitude } from '../../util'
import { isFaceDown, type Platform } from '../motion'

// Motion sensors on the phone. iPhones hand them out only after a tap,
// and forget the permission on every page load.

export function platformOf(ua: string): Platform {
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'other'
}

type MaybePermission = { requestPermission?: () => Promise<string> }

/** Must run inside a tap handler. */
export async function enableMotion(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof DeviceMotionEvent === 'undefined') return 'unsupported'
  try {
    for (const api of [DeviceMotionEvent, DeviceOrientationEvent] as unknown as MaybePermission[]) {
      if (typeof api?.requestPermission === 'function' && (await api.requestPermission()) !== 'granted') return 'denied'
    }
  } catch {
    return 'denied'
  }
  listen()
  return 'granted'
}

let listening = false
let peakEnergy = 0
let beta: number | null = null
let gz: number | null = null

function listen(): void {
  if (listening) return
  listening = true
  window.addEventListener('devicemotion', (e) => {
    const a = e.acceleration
    const g = e.accelerationIncludingGravity
    if (g && g.z !== null) gz = g.z
    let energy: number | null = null
    if (a && a.x !== null && a.y !== null && a.z !== null) energy = magnitude(a.x, a.y, a.z)
    else if (g && g.x !== null && g.y !== null && g.z !== null) energy = Math.abs(magnitude(g.x, g.y, g.z) - 9.81)
    if (energy !== null) peakEnergy = Math.max(peakEnergy, energy)
  })
  window.addEventListener('deviceorientation', (e) => {
    beta = e.beta
  })
}

export interface MotionSample {
  /** Strongest acceleration since the last sample, gravity removed, in m/s². */
  energy: number
  faceDown: boolean
}

/** Calls back four times a second until the returned function is called. */
export function onMotion(cb: (sample: MotionSample) => void): () => void {
  listen()
  peakEnergy = 0
  const platform = platformOf(navigator.userAgent)
  const timer = window.setInterval(() => {
    cb({ energy: peakEnergy, faceDown: isFaceDown(beta, gz, platform) })
    peakEnergy = 0
  }, 250)
  return () => clearInterval(timer)
}
