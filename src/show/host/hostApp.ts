import { joinNet } from '../../net'
import { el, joinUrl, makeCode } from '../../util'
import { botInput } from '../bots'
import { newShow, reduce, screenFor, tvView, type ShowEvent, type ShowState } from '../engine'
import type { PhoneInput, Pid } from '../types'
import { showRoom, WIRE, type GotMsg, type HiMsg, type MediaMeta, type ProfileMsg, type RemoteMsg, type ScreenMsg } from '../wire'
import { celebrate, partyOf, startFestive } from './festive'
import { mediaBytes, putMedia } from './media'
import { addPhotos, loadPack, loadPhotos, packWaits, photoIds, takeKey } from './photos'
import { playMusic, setMusicFile, stopMusic } from './music'
import { clearShow, loadShow, saveShow } from './store'
import { msLeftOf, renderTv, setTimer, type TvActions } from './views'

// The TV page. It owns the show state, feeds the engine with what the
// phones send and with the clock, and tells each phone what to show.

const ROOM_KEY = 'yv-show-room'

export function startShowHost(): void {
  takeKey()
  startFestive()
  const app = document.getElementById('app')!
  app.className = 'show-host'
  // Browsers block sound until the first click, and the show plays music.
  const start = el('button', { class: 'big', textContent: 'Open the show' })
  app.append(
    el('div', { class: 'gate' }, [
      el('h1', { textContent: 'Yolkavision 2027' }),
      el('p', { textContent: 'This screen goes on the TV. Phones join with the QR code.' }),
      start,
      el('p', {}, [el('a', { href: '?lab=1', textContent: 'Phone Lab' })]),
    ]),
  )
  start.onclick = () => {
    app.replaceChildren()
    run(app)
  }
}

/** A screen message without its countdown, so that a ticking clock alone does not count as a change. */
function signature(value: unknown): string {
  return JSON.stringify(value, (key, v) => (key === 'msLeft' ? 0 : v))
}

function run(app: HTMLElement): void {
  let room = sessionStorage.getItem(ROOM_KEY)
  if (!room) {
    room = makeCode()
    sessionStorage.setItem(ROOM_KEY, room)
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const net = joinNet(showRoom(room))
  let state: ShowState = loadShow(room) ?? newShow(room, Math.floor(Math.random() * 2 ** 31))

  const peerOf = new Map<Pid, string>()
  const pidOf = new Map<string, Pid>()
  const lastSent = new Map<Pid, string>()
  const bots = new Set<Pid>()
  const botRng = Math.random
  let musicName: string | null = null
  let pack: 'idle' | 'loading' | 'failed' = 'idle'
  const query = new URLSearchParams(location.search)
  const testing = query.has('bots') || query.has('test')
  loadPhotos()
  let lastDrawn = ''
  let stageTotal = 1
  let party = partyOf(tvView(state))

  // --- talking to phones -------------------------------------------------

  function messageFor(pid: Pid): ScreenMsg {
    const p = state.players[pid]
    if (!p) {
      return { phase: 'rejected', screen: { kind: 'wait', text: 'The show has started. Ask the host to let you in.' }, paused: false, you: null }
    }
    const d = p.delegationId ? state.delegations[p.delegationId] : undefined
    return {
      phase: state.phase,
      screen: screenFor(state, pid),
      paused: state.paused,
      you: {
        name: p.name,
        delegationId: p.delegationId,
        delegationName: d?.name ?? '',
        flag: d?.flag ?? '',
        score: p.score,
        remote: state.remotePid === pid,
        motion: p.motion,
        hasSelfie: p.selfie !== null,
      },
    }
  }

  function push(pid: Pid, force = false): void {
    const peer = peerOf.get(pid)
    if (!peer) return
    const msg = messageFor(pid)
    const sig = signature(msg)
    if (!force && lastSent.get(pid) === sig) return
    lastSent.set(pid, sig)
    net.send(WIRE.screen, msg, peer)
  }

  function sendFace(owner: Pid, toPeer?: string): void {
    const bytes = mediaBytes(state.players[owner]?.selfie ?? null)
    if (!bytes) return
    const targets = toPeer ? [toPeer] : [...peerOf.values()]
    for (const peer of targets) net.send(WIRE.media, bytes, peer, { pid: owner })
  }

  // --- the one place state changes ---------------------------------------

  function dispatch(event: ShowEvent): void {
    const next = reduce(state, event)
    if (next === state) return
    state = next
    saveShow(state)
    draw()
    for (const pid of peerOf.keys()) push(pid)
  }

  function draw(): void {
    const view = tvView(state)
    const sig = signature({ view, paused: state.paused, players: state.players, delegations: state.delegations, remote: state.remotePid, musicName, pack, photos: state.photos })
    const ms = msLeftOf(view)
    // Once, when the winner appears; a reload of the page does not repeat it.
    const now = partyOf(view)
    if (now && !party) celebrate(now)
    party = now
    if (sig !== lastDrawn) {
      lastDrawn = sig
      stageTotal = Math.max(1, ms ?? 1)
      renderTv(app, { state, view, joinUrl: joinUrl(location.href, room!), local, musicName, testing, pack }, actions)
      if (view.kind === 'freeze' && view.stage === 'dance' && !state.paused) playMusic()
      else stopMusic()
    }
    setTimer(ms === null ? null : ms / stageTotal)
  }

  const actions: TvActions = {
    start: () => dispatch({ type: 'start' }),
    togglePause: () => togglePause(),
    skipGame: () => dispatch({ type: 'skipGame' }),
    newShow() {
      if (state.phase === 'playing' && !confirm('End this show and start a new one?')) return
      clearShow()
      sessionStorage.removeItem(ROOM_KEY)
      // Same address, so ?test stays on.
      location.reload()
    },
    toggleRemote: (pid) => dispatch({ type: 'remote', pid: state.remotePid === pid ? null : pid }),
    pickMusic(file) {
      setMusicFile(file)
      musicName = file.name
      draw()
    },
    pickPhotos(files) {
      void addPhotos(files).then(() => dispatch({ type: 'photos', ids: photoIds() }))
    },
  }

  dispatch({ type: 'photos', ids: photoIds() })
  if (packWaits()) {
    pack = 'loading'
    loadPack()
      .then(() => (pack = 'idle'), () => (pack = 'failed'))
      .then(() => {
        dispatch({ type: 'photos', ids: photoIds() })
        draw()
      })
  }

  function next(): void {
    dispatch(state.phase === 'lobby' ? { type: 'start' } : { type: 'skip' })
  }
  function togglePause(): void {
    dispatch({ type: state.paused ? 'resume' : 'pause' })
  }

  // --- messages from phones ----------------------------------------------

  net.declare(WIRE.screen)
  net.declare(WIRE.got)

  net.on<HiMsg>(WIRE.hi, (msg, peer) => {
    if (typeof msg?.pid !== 'string' || msg.pid.length > 40) return
    const pid = msg.pid
    const old = peerOf.get(pid)
    if (old) pidOf.delete(old)
    peerOf.set(pid, peer)
    pidOf.set(peer, pid)
    lastSent.delete(pid)
    dispatch({ type: 'join', pid })
    dispatch({ type: 'connection', pid, connected: true })
    push(pid, true)
    // The newcomer needs everyone's face for the portrait round.
    for (const owner of state.order) sendFace(owner, peer)
  })

  net.on<ProfileMsg>(WIRE.profile, (msg, peer) => {
    const pid = pidOf.get(peer)
    if (!pid || typeof msg !== 'object' || msg === null) return
    dispatch({
      type: 'profile',
      pid,
      ...(typeof msg.name === 'string' ? { name: msg.name } : {}),
      ...(typeof msg.motion === 'boolean' ? { motion: msg.motion } : {}),
      ...(msg.delegation && typeof msg.delegation === 'object' ? { delegation: msg.delegation } : {}),
    })
  })

  net.on<PhoneInput>(WIRE.input, (msg, peer) => {
    const pid = pidOf.get(peer)
    if (!pid || typeof msg !== 'object' || msg === null || typeof msg.id !== 'string') return
    // Phones never name a picture themselves; pictures arrive through the media channel.
    if (msg.kind === 'choice' && typeof msg.option === 'string') dispatch({ type: 'input', pid, input: msg })
    if (msg.kind === 'motion' && typeof msg.energy === 'number') {
      dispatch({ type: 'input', pid, input: { kind: 'motion', id: msg.id, energy: msg.energy, faceDown: msg.faceDown === true } })
    }
  })

  net.on<ArrayBuffer | Uint8Array>(WIRE.media, (data, peer, meta) => {
    const pid = pidOf.get(peer)
    const info = meta as unknown as MediaMeta
    if (!pid || !state.players[pid] || !('purpose' in info)) return
    if (!(data instanceof ArrayBuffer) && !(data instanceof Uint8Array)) return
    const media = putMedia(data)
    // The phone sends a picture again until it hears this.
    if (typeof info.n === 'string') net.send(WIRE.got, { n: info.n, ok: media !== null } satisfies GotMsg, peer)
    if (!media) return
    if (info.purpose === 'selfie') {
      dispatch({ type: 'profile', pid, selfie: media })
      sendFace(pid)
    } else if (typeof info.id === 'string') {
      dispatch({ type: 'input', pid, input: { kind: 'media', id: info.id, media } })
    }
  })

  net.on<RemoteMsg>(WIRE.remote, (msg, peer) => {
    if (pidOf.get(peer) !== state.remotePid || !state.remotePid) return
    if (msg?.action === 'next') next()
    if (msg?.action === 'pause') togglePause()
  })

  net.onPeerLeave((peer) => {
    const pid = pidOf.get(peer)
    if (!pid) return
    pidOf.delete(peer)
    peerOf.delete(pid)
    dispatch({ type: 'connection', pid, connected: false })
  })

  // --- clock, keyboard, bots ---------------------------------------------

  let before = performance.now()
  setInterval(() => {
    const now = performance.now()
    // A sleeping laptop must not jump the show forward by an hour.
    const elapsed = Math.min(1000, now - before)
    before = now
    for (const pid of bots) {
      const screen = screenFor(state, pid)
      if (screen.kind !== 'motion' && botRng() > 0.2) continue
      const input = botInput(screen, pid, botRng)
      if (input) dispatch({ type: 'input', pid, input })
    }
    dispatch({ type: 'tick', elapsedMs: elapsed })
    draw()
  }, 250)

  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.repeat) return
    if (e.code === 'Space') {
      e.preventDefault()
      next()
    } else if (e.code === 'KeyP') togglePause()
    else if (e.code === 'KeyS' && testing) actions.skipGame()
  })

  // Testing: ?bots=N adds fake players who answer on their own, ?test adds four.
  const wanted = Math.min(8, query.has('bots') ? Number(query.get('bots')) || 0 : query.has('test') ? 4 : 0)
  for (let i = 1; i <= wanted; i++) {
    const pid = `bot${i}`
    bots.add(pid)
    if (state.phase !== 'lobby' || state.players[pid]) {
      dispatch({ type: 'connection', pid, connected: true })
      continue
    }
    dispatch({ type: 'join', pid })
    dispatch({ type: 'profile', pid, name: `Bot ${i}`, motion: true })
    dispatch({
      type: 'profile',
      pid,
      delegation: { name: `Bot ${i}`, flag: '🤖' },
    })
  }

  draw()
}
