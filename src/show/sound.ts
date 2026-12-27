// Every sound effect of the show, made in code: no files to load.
// Browsers allow sound only after a tap or click, so each sound wakes the
// audio first; all callers run after one.

let ctx: AudioContext | null = null
let out: GainNode | null = null

function wake(): { ctx: AudioContext; out: GainNode; now: number } | null {
  try {
    if (!ctx || !out) {
      ctx = new AudioContext()
      out = ctx.createGain()
      out.connect(ctx.destination)
    }
    // iPhones suspend the audio after the camera or the lock screen.
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    return { ctx, out, now: ctx.currentTime + 0.01 }
  } catch {
    return null // no audio on this device: the show works without it
  }
}

/** A soft click for ordinary buttons. */
export function tap(pitch = 1): void {
  const a = wake()
  if (!a) return
  const osc = a.ctx.createOscillator()
  const gain = a.ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(880 * pitch, a.now)
  osc.frequency.exponentialRampToValueAtTime(620 * pitch, a.now + 0.07)
  gain.gain.setValueAtTime(0.0001, a.now)
  gain.gain.exponentialRampToValueAtTime(0.16, a.now + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, a.now + 0.09)
  osc.connect(gain).connect(a.out)
  osc.start(a.now)
  osc.stop(a.now + 0.1)
}

/** Several slightly detuned saws through a low-pass: brass for the fanfare, a horn when harsh. */
function brass(notes: number[], from: number, length: number, volume: number, brightness: number, slide = 1): void {
  const a = wake()
  if (!a) return
  const at = a.now + from
  const filter = a.ctx.createBiquadFilter()
  const gain = a.ctx.createGain()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(brightness * 0.4, at)
  filter.frequency.linearRampToValueAtTime(brightness, at + 0.05)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.03)
  gain.gain.setValueAtTime(volume, at + length * 0.6)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  filter.connect(gain).connect(a.out)
  for (const note of notes) {
    for (const detune of [-7, 7]) {
      const osc = a.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.detune.value = detune
      osc.frequency.setValueAtTime(note * slide, at)
      osc.frequency.exponentialRampToValueAtTime(note, at + 0.05)
      osc.connect(filter)
      osc.start(at)
      osc.stop(at + length + 0.02)
    }
  }
}

/** One short blast of an air horn. */
export function airhorn(): void {
  brass([466, 587, 698], 0, 0.7, 0.1, 5200, 0.86)
}

/** Ta-daa! The big one, for the winner of the night, is louder and longer. */
export function tada(big: boolean): void {
  const volume = big ? 0.06 : 0.035
  brass([392, 494, 587], 0, 0.16, volume, 2400)
  brass([392, 523, 659, 784], 0.2, big ? 2 : 1.1, volume, 2800)
}

/** A distant firework: a soft thud with a crackle after it. */
export function boom(): void {
  const a = wake()
  if (!a) return
  const length = 0.9
  const noise = a.ctx.createBuffer(1, Math.ceil(a.ctx.sampleRate * length), a.ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length
    const crackle = t > 0.2 && Math.random() < 0.004 ? 1.6 : 0
    samples[i] = (Math.random() * 2 - 1) * ((1 - t) ** 5 + crackle * (1 - t))
  }
  const source = a.ctx.createBufferSource()
  const filter = a.ctx.createBiquadFilter()
  const gain = a.ctx.createGain()
  source.buffer = noise
  filter.type = 'lowpass'
  filter.frequency.value = 900
  gain.gain.value = 0.5
  source.connect(filter).connect(gain).connect(a.out)
  source.start(a.now)
}
