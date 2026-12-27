import { joinNet } from '../../net'
import { el, makeId } from '../../util'
import { airhorn, tap } from '../sound'
import type { PhoneInput, PhoneScreen, Pid } from '../types'
import { showRoom, WIRE, type GotMsg, type HiMsg, type MediaMeta, type ProfileMsg, type RemoteMsg, type ScreenMsg } from '../wire'
import { shrink, takePhoto } from './camera'
import { COLORS, exportStrokes, renderStrokes, WIDTHS, type Stroke } from './draw'
import { makeOutbox } from './outbox'
import { enableMotion, onMotion } from './sensors'

// The phone page. It shows whatever screen the TV sends and sends taps,
// pictures and motion back. It decides nothing about the game.

const FLAGS = ['🎄', '❄️', '⭐', '🍾', '🎁', '🦌', '🐻', '🚀', '🍊', '🥟', '🧦', '🎩', '🦊', '🐧', '🍕', '🎺', '🪩', '🔥', '🌶️', '🧊', '🦄', '🐙', '🍀', '👑']

type Timed = Extract<PhoneScreen, { msLeft: number }>

export function startShowPhone(code: string): void {
  const app = document.getElementById('app')!
  app.className = 'show-phone'

  const pid = loadPid()
  const net = joinNet(showRoom(code))
  let hostId: string | null = null
  let msg: ScreenMsg | null = null
  let renderedKey = ''
  let sensors: 'unknown' | 'granted' | 'denied' | 'unsupported' = 'unknown'
  let selfieHandled = false
  let selfieNote = ''
  const faces = new Map<Pid, string>()
  /** Things to stop when the screen changes: timers, sensor streams. */
  let cleanups: (() => void)[] = []

  // --- network -----------------------------------------------------------

  net.declare(WIRE.profile)
  net.declare(WIRE.input)
  net.declare(WIRE.remote)
  // Every peer gets the hello; only the TV answers it.
  net.on<HiMsg>(WIRE.hi, () => {})
  net.onPeerJoin((peer) => net.send(WIRE.hi, { pid } satisfies HiMsg, peer))

  const outbox = makeOutbox(`yv-outbox-${code}`, (p) => {
    if (hostId) net.send(WIRE.media, p.bytes, hostId, { ...p.meta, n: p.n })
  })
  setInterval(() => outbox.flush(), 4000)

  net.on<ScreenMsg>(WIRE.screen, (incoming, peer) => {
    const back = hostId !== peer
    hostId = peer
    msg = incoming
    if (back) outbox.flush()
    render()
  })

  // The TV says whether a picture arrived.
  net.on<GotMsg>(WIRE.got, (got, peer) => {
    const parcel = outbox.waiting()
    if (peer !== hostId || typeof got?.n !== 'string' || !outbox.settle(got.n)) return
    if (parcel?.meta.purpose === 'selfie') {
      if (got.ok) selfieHandled = true
      else selfieNote = 'That did not work. Try again, or skip.'
    }
    render()
  })

  net.on<ArrayBuffer | Uint8Array>(WIRE.media, (data, peer, meta) => {
    const info = meta as unknown as MediaMeta
    if (peer !== hostId || !('pid' in info)) return
    const old = faces.get(info.pid)
    if (old) URL.revokeObjectURL(old)
    faces.set(info.pid, URL.createObjectURL(new Blob([data as BlobPart], { type: 'image/jpeg' })))
    for (const img of document.querySelectorAll<HTMLImageElement>(`img[data-pid="${CSS.escape(info.pid)}"]`)) img.src = faces.get(info.pid)!
  })

  net.onPeerLeave((peer) => {
    if (peer !== hostId) return
    hostId = null
    render()
    scheduleRescue()
  })

  const toTv = {
    profile: (p: ProfileMsg) => hostId && net.send(WIRE.profile, p, hostId),
    input: (i: PhoneInput) => hostId && net.send(WIRE.input, i, hostId),
    remote: (r: RemoteMsg) => hostId && net.send(WIRE.remote, r, hostId),
    async media(blob: Blob, meta: MediaMeta) {
      outbox.put(new Uint8Array(await blob.arrayBuffer()), meta as unknown as Record<string, string>)
    },
  }

  // If the TV does not come back by itself, reload. The phone keeps its
  // identity, so it returns to the same place in the show.
  let rescue: number | undefined
  function scheduleRescue(): void {
    clearTimeout(rescue)
    rescue = window.setTimeout(() => {
      if (hostId || document.visibilityState !== 'visible') return
      const last = Number(sessionStorage.getItem('yv-reload') ?? 0)
      if (Date.now() - last < 20000) return
      sessionStorage.setItem('yv-reload', String(Date.now()))
      location.reload()
    }, 8000)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    keepAwake()
    if (!hostId) scheduleRescue()
    else net.ping(hostId).catch(() => scheduleRescue())
  })
  scheduleRescue()

  function keepAwake(): void {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') navigator.wakeLock.request('screen').catch(() => {})
  }
  document.addEventListener('click', keepAwake)

  // Every button clicks softly; Ready honks. The tapping race makes its own sound.
  document.addEventListener(
    'click',
    (e) => {
      const button = e.target instanceof Element ? e.target.closest('button') : null
      if (!button || button.disabled || button.classList.contains('tap-pad')) return
      if (button.dataset.sound === 'horn') airhorn()
      else tap()
    },
    true,
  )

  // --- drawing the screen ------------------------------------------------

  function show(key: string, build: () => (Node | string)[]): void {
    if (key === renderedKey) return
    renderedKey = key
    for (const stop of cleanups) stop()
    cleanups = []
    app.replaceChildren(...build())
  }

  function header(): HTMLElement {
    const you = msg?.you
    return el('header', {}, [
      el('span', { textContent: you ? `${you.flag} ${you.name}` : `Room ${code}` }),
      el('strong', { textContent: you && msg?.phase !== 'lobby' ? `${you.score} pts` : '' }),
    ])
  }

  function remoteBar(): Node[] {
    if (!msg?.you?.remote) return []
    const next = el('button', { textContent: msg.phase === 'lobby' ? 'Start the show' : 'Next' })
    next.onclick = () => toTv.remote({ action: 'next' })
    const pause = el('button', { textContent: msg.paused ? 'Continue' : 'Pause' })
    pause.onclick = () => toTv.remote({ action: 'pause' })
    return [el('nav', { class: 'remote' }, msg.phase === 'lobby' ? [next] : [next, pause])]
  }

  function big(text: string, extra: Node[] = []): Node[] {
    return [header(), el('main', { class: 'center' }, [el('p', { class: 'bigtext', textContent: text }), ...extra]), ...remoteBar()]
  }

  /** A bar that empties as the time runs out. Returns the bar and the moment it ends. */
  function timerBar(screen: Timed): HTMLElement {
    const total = Math.max(1, screen.msLeft)
    const endAt = performance.now() + screen.msLeft
    const fill = el('div')
    const tick = window.setInterval(() => {
      fill.style.width = `${Math.max(0, ((endAt - performance.now()) / total) * 100)}%`
    }, 100)
    cleanups.push(() => clearInterval(tick))
    fill.style.width = '100%'
    return el('div', { class: 'timer' }, [fill])
  }

  function render(): void {
    if (!msg || !hostId) {
      show(`offline:${!!msg}`, () => big(msg ? 'Lost the TV. Reconnecting…' : 'Looking for the TV…'))
      return
    }
    if (msg.phase === 'rejected' || !msg.you) {
      show('rejected', () => big(msg!.screen.kind === 'wait' ? msg!.screen.text : 'The show has started.'))
      return
    }
    if (msg.phase === 'lobby') return renderLobby(msg)
    // After a reload the phone has lost its sensor permission. One tap brings it back.
    if (msg.phase === 'playing' && msg.you.motion && sensors === 'unknown') {
      show('return', () => {
        const back = el('button', { class: 'huge', textContent: 'Tap to return to the show' })
        back.onclick = () => void switchOnMotion()
        return [header(), el('main', { class: 'center' }, [back])]
      })
      return
    }
    if (msg.phase === 'playing' && msg.paused) {
      show(`paused:${msg.you.remote}`, () => big('Paused. The game goes on in a moment.'))
      return
    }
    renderScreen(msg)
  }

  async function switchOnMotion(): Promise<void> {
    sensors = await enableMotion()
    toTv.profile({ motion: sensors === 'granted' })
    renderedKey = ''
    render()
  }

  // --- lobby -------------------------------------------------------------

  function renderLobby(m: ScreenMsg): void {
    const you = m.you!
    const step = !you.name ? 'name' : !you.hasSelfie && !selfieHandled ? 'selfie' : !you.delegationId ? 'flag' : sensors === 'unknown' ? 'motion' : 'ready'
    const sending = outbox.waiting()?.meta.purpose === 'selfie'
    const detail = step === 'ready' ? JSON.stringify(you) : step === 'selfie' ? `${sending}:${selfieNote}` : ''
    show(`lobby:${step}:${detail}`, () => {
      if (step === 'name') {
        const input = el('input', { type: 'text', maxLength: 16, placeholder: 'Your name', autocomplete: 'off' })
        const go = el('button', { class: 'huge', textContent: 'Join' })
        const submit = () => input.value.trim() && toTv.profile({ name: input.value })
        go.onclick = submit
        // No return value here: a handler that returns false cancels the key.
        input.onkeydown = (e) => {
          if (e.key === 'Enter') submit()
        }
        return [header(), el('main', { class: 'center' }, [el('h1', { textContent: 'Welcome to Yolkavision' }), input, go])]
      }
      if (step === 'selfie') {
        const skip = el('button', { class: 'quiet', textContent: 'Skip' })
        skip.onclick = () => {
          outbox.drop()
          selfieHandled = true
          render()
        }
        if (sending) return [header(), el('main', { class: 'center' }, [el('h1', { textContent: 'Sending your photo to the TV…' }), skip])]
        const shoot = el('button', { class: 'huge', textContent: 'Take a selfie' })
        const status = el('p', { textContent: selfieNote || 'The TV shows your face next to your name.' })
        shoot.onclick = async () => {
          const file = await takePhoto()
          if (!file) return
          status.textContent = 'Sending…'
          try {
            selfieNote = ''
            await toTv.media(await shrink(file, 320), { purpose: 'selfie' })
          } catch {
            selfieNote = 'That did not work. Try again, or skip.'
          }
          render()
        }
        return [header(), el('main', { class: 'center' }, [el('h1', { textContent: `Hello, ${you.name}` }), status, shoot, skip])]
      }
      if (step === 'flag') {
        let flag = FLAGS[Math.floor(Math.random() * FLAGS.length)]
        const picker = el('div', { class: 'flags' })
        const paint = () =>
          picker.replaceChildren(
            ...FLAGS.map((f) => {
              const b = el('button', { class: f === flag ? 'on' : '', textContent: f })
              b.onclick = () => {
                flag = f
                paint()
              }
              return b
            }),
          )
        paint()
        const create = el('button', { class: 'huge', textContent: 'This is my flag' })
        create.onclick = () => toTv.profile({ delegation: { name: you.name, flag } })
        return [
          header(),
          el('main', {}, [
            el('h1', { textContent: 'Pick your flag' }),
            el('p', { textContent: 'Everyone plays for themselves.' }),
            picker,
            create,
          ]),
        ]
      }
      if (step === 'motion') {
        const on = el('button', { class: 'huge', textContent: 'Switch on motion' })
        on.onclick = () => void switchOnMotion()
        return [
          header(),
          el('main', { class: 'center' }, [
            el('h1', { textContent: 'One last tap' }),
            el('p', { textContent: 'Some rounds read how your phone moves. If the phone asks, choose Allow.' }),
            on,
          ]),
        ]
      }
      const note =
        sensors === 'granted' ? 'Motion is on.' : 'This phone has no motion sensors in the browser. You sit out Champagne Shake.'
      return big(`${you.flag} ${you.delegationName}`, [
        el('p', { textContent: `You are in, ${you.name}. ${note}` }),
        el('p', { textContent: 'Watch the TV. The show starts soon.' }),
      ])
    })
  }

  // --- screens during the show -------------------------------------------

  function renderScreen(m: ScreenMsg): void {
    const s = m.screen
    const state = s.kind === 'choice' ? s.picked : s.kind === 'draw' || s.kind === 'photo' ? s.sent : ''
    const key = `${m.phase}:${s.kind}:${'id' in s ? s.id : s.text}:${state}:${m.paused}:${m.you!.remote}:${m.you!.score}`
    show(key, () => {
      switch (s.kind) {
        case 'wait':
          return big(s.text)
        case 'choice':
          return choice(s)
        case 'photo':
          return photo(s)
        case 'draw':
          return drawing(s)
        case 'motion':
          return motion(s)
        case 'tap':
          return tapping(s)
      }
    })
  }

  function choice(s: Extract<PhoneScreen, { kind: 'choice' }>): Node[] {
    const buttons = s.options.map((o) => {
      const b = el('button', { class: `option ${s.picked === o.id ? 'on' : ''}`, disabled: s.picked !== null }, [
        ...(o.pid ? [faceImg(o.pid)] : []),
        el('span', { textContent: o.label }),
      ])
      if (o.id === 'ready' && s.id.startsWith('intro:')) b.dataset.sound = 'horn'
      b.onclick = () => {
        toTv.input({ kind: 'choice', id: s.id, option: o.id })
        // Show the tap at once; the TV confirms a moment later.
        for (const other of buttons) other.disabled = true
        b.classList.add('on')
      }
      return b
    })
    return [
      header(),
      timerBar(s),
      el('main', {}, [el('h1', { textContent: s.prompt }), ...(s.note ? [el('p', { textContent: s.note })] : []), el('div', { class: `options ${s.options.some((o) => o.pid) ? 'people' : ''}` }, buttons)]),
      ...remoteBar(),
    ]
  }

  function faceImg(owner: Pid): HTMLElement {
    const img = el('img', { class: 'mini', alt: '' })
    img.dataset.pid = owner
    const url = faces.get(owner)
    if (url) img.src = url
    return img
  }

  function photo(s: Extract<PhoneScreen, { kind: 'photo' }>): Node[] {
    const status = el('p', { textContent: outbox.waiting()?.meta.id === s.id ? 'Sending…' : s.sent ? 'Sent. Retake it if you dare.' : '' })
    const shoot = el('button', { class: 'huge', textContent: s.sent ? 'Retake' : 'Take the photo' })
    shoot.onclick = async () => {
      const file = await takePhoto()
      if (!file) return
      status.textContent = 'Sending…'
      try {
        await toTv.media(await shrink(file, 640), { purpose: 'step', id: s.id })
      } catch {
        status.textContent = 'That did not work. Try again.'
      }
    }
    return [header(), timerBar(s), el('main', { class: 'center' }, [el('h1', { textContent: s.prompt }), shoot, status]), ...remoteBar()]
  }

  function drawing(s: Extract<PhoneScreen, { kind: 'draw' }>): Node[] {
    if (s.sent) return big('Your portrait hangs in the gallery. Tell nobody who it is.')
    const side = Math.min(window.innerWidth - 24, window.innerHeight - 260, 520)
    const canvas = el('canvas', { width: side * 2, height: side * 2, class: 'pad' })
    canvas.style.width = canvas.style.height = `${side}px`
    const ctx = canvas.getContext('2d')!
    const strokes: Stroke[] = []
    let color = COLORS[0]
    let width = WIDTHS[0]
    let current: Stroke | null = null
    let sent = false
    const repaint = () => renderStrokes(ctx, strokes, side * 2)
    repaint()

    const at = (e: PointerEvent): [number, number] => {
      const box = canvas.getBoundingClientRect()
      return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]
    }
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      current = { color, width, points: [at(e)] }
      strokes.push(current)
      repaint()
    }
    canvas.onpointermove = (e) => {
      if (!current) return
      current.points.push(at(e))
      repaint()
    }
    canvas.onpointerup = canvas.onpointercancel = () => (current = null)

    const send = async () => {
      if (sent) return
      sent = true
      done.disabled = true
      done.textContent = 'Sending…'
      await toTv.media(await exportStrokes(strokes, 480), { purpose: 'step', id: s.id })
    }
    // Hand in whatever is on the canvas just before the time runs out.
    const auto = window.setTimeout(() => strokes.length > 0 && void send(), Math.max(0, s.msLeft - 1500))
    cleanups.push(() => clearTimeout(auto))

    const palette = el('div', { class: 'palette' })
    const paintTools = () =>
      palette.replaceChildren(
        ...COLORS.map((c) => {
          const b = el('button', { class: `swatch ${c === color ? 'on' : ''}` })
          b.style.background = c
          b.onclick = () => {
            color = c
            paintTools()
          }
          return b
        }),
        ...WIDTHS.map((w, i) => {
          const b = el('button', { class: `tool ${w === width ? 'on' : ''}`, textContent: i === 0 ? 'Thin' : 'Thick' })
          b.onclick = () => {
            width = w
            paintTools()
          }
          return b
        }),
      )
    paintTools()
    const undo = el('button', { class: 'tool', textContent: 'Undo' })
    undo.onclick = () => {
      strokes.pop()
      repaint()
    }
    const clear = el('button', { class: 'tool', textContent: 'Clear' })
    clear.onclick = () => {
      strokes.length = 0
      repaint()
    }
    const done = el('button', { class: 'wide', textContent: 'Done' })
    done.onclick = () => void send()
    return [header(), timerBar(s), el('main', { class: 'drawing' }, [el('h1', { textContent: s.prompt }), canvas, palette, el('div', { class: 'palette' }, [undo, clear]), done])]
  }

  /** Taps so far, kept outside the screen so that a redraw does not lose them. */
  const tapped = { id: '', count: 0 }

  function tapping(s: Extract<PhoneScreen, { kind: 'tap' }>): Node[] {
    if (tapped.id !== s.id) Object.assign(tapped, { id: s.id, count: 0 })
    const fill = el('div', { class: 'fill' })
    const pad = el('button', { class: 'tap-pad' }, [fill, el('span', { textContent: s.text })])
    const report = () => tapped.count >= s.taps && toTv.input({ kind: 'choice', id: s.id, option: 'full' })
    const paint = () => (fill.style.height = `${Math.min(100, (100 * tapped.count) / s.taps)}%`)
    // pointerdown counts every finger and does not wait for the release.
    pad.onpointerdown = (e) => {
      e.preventDefault()
      if (tapped.count < s.taps) tap(1 + tapped.count / s.taps) // climbs as the button fills
      tapped.count++
      paint()
      if (tapped.count === s.taps) report()
    }
    paint()
    // Until the TV confirms by changing the screen, say it again.
    const again = window.setInterval(report, 400)
    cleanups.push(() => clearInterval(again))
    return [timerBar(s), el('main', { class: 'tapping' }, [pad])]
  }

  function motion(s: Extract<PhoneScreen, { kind: 'motion' }>): Node[] {
    cleanups.push(onMotion((sample) => toTv.input({ kind: 'motion', id: s.id, ...sample })))
    return [el('main', { class: `motion ${s.mode}` }, [el('p', { textContent: s.text })])]
  }

  render()
}

function loadPid(): string {
  try {
    const saved = localStorage.getItem('yv-pid')
    if (saved) return saved
    const id = makeId()
    localStorage.setItem('yv-pid', id)
    return id
  } catch {
    return makeId() // private mode: a new identity on every load
  }
}
