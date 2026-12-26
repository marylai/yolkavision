// Music for Freeze, Comrade!. Either a file the host picks from the PC
// (it never leaves the PC), or a plain beat made in code.

let audio: HTMLAudioElement | null = null
let ctx: AudioContext | null = null
let beat: number | undefined
let playing = false

export function setMusicFile(file: File): void {
  stopMusic()
  if (audio) URL.revokeObjectURL(audio.src)
  audio = new Audio(URL.createObjectURL(file))
  audio.loop = true
}

function thump(at: number, frequency: number, length: number, volume: number): void {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.setValueAtTime(frequency, at)
  osc.frequency.exponentialRampToValueAtTime(frequency / 3, at + length)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + length)
}

export function playMusic(): void {
  if (playing) return
  playing = true
  if (audio) {
    void audio.play().catch(() => {})
    return
  }
  // No file: kick on every beat, a higher tick in between, 124 beats a minute.
  ctx ??= new AudioContext()
  void ctx.resume()
  let step = 0
  const tick = () => {
    if (!ctx) return
    const now = ctx.currentTime
    if (step % 2 === 0) thump(now, 150, 0.25, 0.9)
    else thump(now, 900, 0.05, 0.2)
    if (step % 8 === 6) thump(now, 500, 0.12, 0.35)
    step++
  }
  tick()
  beat = window.setInterval(tick, 60000 / 124 / 2)
}

export function stopMusic(): void {
  if (!playing) return
  playing = false
  audio?.pause()
  clearInterval(beat)
}
