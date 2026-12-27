import { drawQr } from '../../qr'
import { el } from '../../util'
import { delegationTotals, type ShowState } from '../engine'
import type { MediaId, Pid, TvView } from '../types'
import { mediaUrl } from './media'
import { photoUrl, PICTURE_IDS } from './photos'

// Everything the TV draws. One function per kind of view; all of them
// build plain DOM from the show state and never change it.

export type AnyView = TvView | { kind: 'lobby' } | { kind: 'done' }

export interface TvModel {
  state: ShowState
  view: AnyView
  joinUrl: string
  local: boolean
  musicName: string | null
  /** Opened with ?bots or ?test: shows the Skip game button. */
  testing: boolean
  /** The locked quiz pictures from the site. */
  pack: 'idle' | 'loading' | 'failed'
}

export interface TvActions {
  start(): void
  skipGame(): void
  togglePause(): void
  newShow(): void
  toggleRemote(pid: Pid): void
  pickMusic(file: File): void
  pickPhotos(files: File[]): void
}

type Kind<K extends TvView['kind']> = Extract<TvView, { kind: K }>

const nameOf = (s: ShowState, pid: Pid) => s.players[pid]?.name ?? '?'
const names = (s: ShowState, pids: Pid[]) => pids.map((pid) => nameOf(s, pid)).join(', ')

/** A picture, or a grey tile with a letter when the picture is gone. */
function picture(media: MediaId | null, letter: string, cls = ''): HTMLElement {
  const url = mediaUrl(media)
  if (url) return el('img', { class: `pic ${cls}`, src: url, alt: '' })
  return el('div', { class: `pic tile ${cls}`, textContent: letter.slice(0, 1).toUpperCase() || '?' })
}

function face(s: ShowState, pid: Pid, extra = ''): HTMLElement {
  const p = s.players[pid]
  return el('figure', { class: `face ${extra}` }, [
    picture(p?.selfie ?? null, p?.name ?? '?'),
    el('figcaption', { textContent: p?.name ?? '?' }),
  ])
}

function faces(s: ShowState, pids: Pid[], extra = ''): HTMLElement {
  return el('div', { class: 'faces' }, pids.map((pid) => face(s, pid, extra)))
}

/** Every player, with a tick on those who have answered. */
function roster(s: ShowState, done: Pid[]): HTMLElement {
  return el('div', { class: 'faces small' }, s.order.map((pid) => face(s, pid, done.includes(pid) ? 'ticked' : 'waiting')))
}

function delegationLabel(s: ShowState, id: string): string {
  const d = s.delegations[id]
  return d ? `${d.flag} ${d.name}` : '?'
}

/** Who drinks right now, according to the view on screen. */
export function drinkersOf(view: AnyView): Pid[] {
  switch (view.kind) {
    case 'question':
    case 'court':
      return view.reveal?.drinks ?? []
    case 'freeze':
      return [...new Set([...view.moved, ...view.lazy])]
    case 'snowstorm':
      return view.drinks ?? []
    default:
      return []
  }
}

export function msLeftOf(view: AnyView): number | null {
  return 'msLeft' in view ? view.msLeft : null
}

// --- lobby -------------------------------------------------------------

function lobby(m: TvModel, a: TvActions): HTMLElement {
  const s = m.state
  const qr = el('canvas', { width: 420, height: 420, class: 'qr' })
  drawQr(qr, m.joinUrl)
  const side = el('aside', {}, [
    el('h1', { textContent: 'Yolkavision 2027' }),
    qr,
    el('p', { class: 'code', textContent: `Room ${s.room}` }),
    el('p', { class: 'hint', textContent: 'Scan with the phone camera. Do not open the link inside a chat app.' }),
  ])
  if (m.local) {
    side.append(
      el('p', { class: 'warn', textContent: 'This page runs on localhost. Real phones need the hosted HTTPS address.' }),
      el('a', { href: m.joinUrl, target: '_blank', textContent: 'Open a test phone in a new tab' }),
    )
  }

  const groups = s.order.length ? [{ title: 'Players', pids: s.order }] : []

  const cards = groups.map((g) =>
    el('section', { class: 'delegation' }, [
      el('h3', { textContent: g.title }),
      el(
        'div',
        { class: 'faces' },
        g.pids.map((pid) => {
          const p = s.players[pid]
          const card = face(s, pid, p.connected ? '' : 'offline')
          const marks = [p.name ? '' : 'typing a name…', p.delegationId ? s.delegations[p.delegationId]?.flag : '', p.motion ? 'motion on' : 'no motion', s.remotePid === pid ? 'REMOTE' : '']
          card.append(el('small', { textContent: marks.filter(Boolean).join(' · ') }))
          card.title = 'Click to give this phone the remote control'
          card.onclick = () => a.toggleRemote(pid)
          return card
        }),
      ),
    ]),
  )

  const named = s.order.filter((pid) => s.players[pid].name).length
  const start = el('button', { class: 'big', textContent: 'Start the show (Space)', disabled: named < 2 })
  start.onclick = a.start
  const photos = el('input', { type: 'file' })
  photos.webkitdirectory = true
  photos.onchange = () => a.pickPhotos([...(photos.files ?? [])])
  const loaded = s.photos?.length ?? 0
  const pictures =
    m.pack === 'loading'
      ? 'loading…'
      : loaded
        ? `${loaded} of ${PICTURE_IDS.length} loaded`
        : m.pack === 'failed'
          ? 'could not load, pick the show-photos folder'
          : 'none: Meet the Furniture is skipped'
  const fresh = el('button', { class: 'quiet', textContent: 'New show' })
  fresh.onclick = a.newShow

  return el('div', { class: 'lobby' }, [
    side,
    el('main', {}, [
      el('h2', { textContent: named === 0 ? 'Waiting for phones…' : `${named} in the room` }),
      ...cards,
      el('div', { class: 'controls' }, [
        start,
        ...(named < 2 ? [el('p', { class: 'note', textContent: `The show starts with 2 or more players who typed their name. Now: ${named}.` })] : []),
        el('label', {}, [
          `Quiz pictures (${pictures}) `,
          photos,
        ]),
        el('p', { class: 'hint', textContent: 'Click a player to hand them the remote. Space: next. P: pause.' }),
        el('p', {}, [el('a', { href: '?lab=1', textContent: 'Phone Lab' }), ' · ', fresh]),
      ]),
    ]),
  ])
}

// --- rounds ------------------------------------------------------------

function introView(s: ShowState, v: Kind<'intro'>): HTMLElement {
  return el('div', { class: 'stage intro' }, [
    el('h2', { textContent: `Game ${v.index} of ${v.of}` }),
    el('h1', { textContent: v.title }),
    el('ul', {}, v.rules.map((rule) => el('li', { textContent: rule }))),
    ...(v.drinks ? [el('p', { class: 'note', textContent: v.drinks })] : []),
    el('p', { textContent: 'Tap Ready on your phone. The game starts when everyone is ready.' }),
    roster(s, v.ready),
  ])
}

function question(s: ShowState, v: Kind<'question'>): HTMLElement {
  const pictureId = v.picture ?? v.reveal?.picture
  const photo = pictureId ? photoUrl(pictureId) : null
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: v.title }),
    el('h1', { textContent: v.prompt }),
    ...(photo ? [el('img', { class: 'product', src: photo, alt: '' })] : []),
    el(
      'div',
      { class: `options n${v.options.length}` },
      v.options.map((o) =>
        el('div', { class: `option ${o.correct ? 'correct' : ''} ${v.reveal && o.correct === false ? 'dim' : ''}` }, [
          el('span', { textContent: o.label }),
          ...(o.count === undefined ? [] : [el('strong', { textContent: String(o.count) })]),
        ]),
      ),
    ),
    ...(v.reveal?.note ? [el('p', { class: 'note', textContent: v.reveal.note })] : []),
    ...(v.reveal?.silent?.length
      ? [el('p', { class: 'note', textContent: `No answer from: ${v.reveal.silent.map((pid) => s.players[pid]?.name ?? '?').join(', ')}` })]
      : []),
    ...(v.reveal ? [] : [roster(s, v.answered)]),
  ])
}

function courtView(s: ShowState, v: Kind<'court'>): HTMLElement {
  const r = v.reveal
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: 'Couples Court' }),
    el('div', { class: 'couple' }, [face(s, v.subject), el('span', { textContent: 'answers, and' }), face(s, v.partner), el('span', { textContent: 'predicts' })]),
    el('h1', { textContent: v.prompt }),
    el(
      'div',
      { class: 'options n4' },
      v.options.map((o) => {
        const tags = [
          r && r.answer === o.label ? `${nameOf(s, v.subject)} said this` : '',
          r && r.prediction === o.label ? `${nameOf(s, v.partner)} predicted this` : '',
        ].filter(Boolean)
        return el('div', { class: `option ${tags.length ? 'correct' : r ? 'dim' : ''}` }, [
          el('span', { textContent: o.label }),
          ...tags.map((t) => el('small', { textContent: t })),
        ])
      }),
    ),
    r
      ? el('p', { class: `verdict ${r.match ? 'good' : 'bad'}`, textContent: r.match ? 'MATCH!' : r.answer && r.prediction ? 'NO MATCH' : 'NO MATCH: somebody stayed silent' })
      : roster(s, v.answered),
  ])
}

function collect(s: ShowState, v: Kind<'collect'>): HTMLElement {
  return el('div', { class: 'stage' }, [el('h2', { textContent: v.title }), el('h1', { textContent: v.prompt }), roster(s, v.done)])
}

function gallery(s: ShowState, v: Kind<'gallery'>): HTMLElement {
  const best = Math.max(0, ...v.items.map((i) => i.votes ?? 0))
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: v.title }),
    el('h1', { textContent: v.prompt }),
    el(
      'div',
      { class: 'gallery' },
      v.items.map((item, i) =>
        el('figure', { class: item.votes !== undefined && item.votes === best && best > 0 ? 'winner' : '' }, [
          picture(item.media, String(i + 1), 'frame'),
          el('figcaption', {
            textContent: item.owner ? `${nameOf(s, item.owner)} · ${item.votes ?? 0} ${item.votes === 1 ? 'vote' : 'votes'}` : `${i + 1}`,
          }),
        ]),
      ),
    ),
    ...(v.items.some((i) => i.owner) ? [] : [roster(s, v.answered)]),
  ])
}

function portrait(s: ShowState, v: Kind<'portrait'>): HTMLElement {
  const r = v.reveal
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: `Portrait Gallery · ${v.index} of ${v.of}` }),
    el('div', { class: 'portrait' }, [
      picture(v.media, '?', 'frame big'),
      r
        ? el('div', {}, [
            el('h1', { textContent: `It is ${nameOf(s, r.subject)}` }),
            face(s, r.subject),
            el('p', { textContent: `Drawn by ${nameOf(s, r.artist)}` }),
            el('p', { class: 'note', textContent: r.right.length ? `Recognised by ${names(s, r.right)}` : 'Recognised by nobody' }),
          ])
        : el('div', {}, [el('h1', { textContent: 'Who is this?' }), roster(s, v.answered)]),
    ]),
  ])
}

function freezeView(s: ShowState, v: Kind<'freeze'>): HTMLElement {
  if (v.stage === 'dance') {
    return el('div', { class: 'stage shout dance' }, [el('h2', { textContent: `Freeze, Comrade! · ${v.round} of ${v.of}` }), el('h1', { textContent: 'DANCE!' })])
  }
  if (v.stage === 'freeze') return el('div', { class: 'stage shout freeze' }, [el('h1', { textContent: 'FREEZE!' })])
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: `Freeze, Comrade! · ${v.round} of ${v.of}` }),
    el('h1', { textContent: v.moved.length ? `Moved: ${names(s, v.moved)}` : 'Nobody moved' }),
    ...(v.lazy.length ? [el('p', { class: 'note', textContent: `Did not dance: ${names(s, v.lazy)}` })] : []),
    ...(v.still.length ? [el('p', { class: 'note', textContent: `Still as ice, 1 point: ${names(s, v.still)}` })] : []),
  ])
}

function charadesView(s: ShowState, v: Kind<'charades'>): HTMLElement {
  const guesser = nameOf(s, v.guesser)
  const explainer = nameOf(s, v.explainer)
  const r = v.reveal
  const title = r
    ? r.activity
    : { ready: `${guesser}, stand up!`, act: `What is ${guesser} doing?`, audience: 'Audience, shout it out!', judge: `${explainer}, did anybody get it?`, reveal: '' }[v.stage]
  const note = {
    ready: `${explainer} says how to move, but never names the activity.`,
    act: `Only ${guesser} may guess. Close enough counts.`,
    audience: 'Close enough counts.',
    judge: 'Tap the result on your phone.',
    reveal: '',
  }[v.stage]
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: `Reverse Charades · Round ${v.round} of ${v.of}` }),
    el('div', { class: 'couple' }, [face(s, v.explainer), el('span', { textContent: 'explains, and' }), face(s, v.guesser), el('span', { textContent: 'acts and guesses' })]),
    el('h1', { textContent: title }),
    r
      ? el('p', {
          class: `verdict ${r.result === 'nobody' ? 'bad' : 'good'}`,
          textContent:
            r.result === 'guesser' ? `1 point each: ${explainer} and ${guesser}` : r.result === 'audience' ? `The audience got it: 1 point for ${explainer}` : 'Nobody got it',
        })
      : el('p', { class: 'note', textContent: note }),
  ])
}

function shakeView(s: ShowState, v: Kind<'shake'>): HTMLElement {
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: 'Champagne Shake' }),
    el('h1', { textContent: v.final ? 'Corks out!' : 'SHAKE YOUR PHONES!' }),
    el(
      'div',
      { class: 'bottles' },
      v.bottles.map((b) => {
        const fill = el('div', { class: 'fill' })
        fill.style.height = `${Math.round(b.pressure * 100)}%`
        return el('div', { class: `bottle ${b.popOrder ? 'popped' : ''}` }, [
          el('strong', { textContent: b.popOrder ? `POP! #${b.popOrder}` : '' }),
          el('div', { class: 'glass' }, [fill]),
          el('span', { textContent: delegationLabel(s, b.delegationId) }),
        ])
      }),
    ),
  ])
}

function snowView(s: ShowState, v: Kind<'snowstorm'>): HTMLElement {
  if (v.drinks) {
    return el('div', { class: 'stage' }, [el('h2', { textContent: 'Snowstorm!' }), el('h1', { textContent: `Too slow: ${names(s, v.drinks)}` })])
  }
  return el('div', { class: 'stage shout snow' }, [
    el('h1', { textContent: 'SNOWSTORM!' }),
    el('p', { class: 'note', textContent: 'Tap until the button is full!' }),
    faces(s, v.done, 'ticked'),
  ])
}

function ceremonyView(s: ShowState, v: Kind<'ceremony'>): HTMLElement {
  const shown = v.rows.slice(0, v.revealed)
  const all = v.revealed >= v.rows.length
  // A shared first place goes to everyone on it.
  const top = v.rows[v.rows.length - 1]?.points
  const winners = v.rows.filter((r) => r.points === top)
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: 'The results of the Yolkavision 2027 jury' }),
    el('h1', { textContent: all ? `Twelve points go to ${winners.map((r) => delegationLabel(s, r.delegationId)).join(' and ')}!` : v.revealed === 0 ? 'The votes are in…' : '…' }),
    el(
      'ol',
      { class: 'board' },
      [...shown].reverse().map((row) =>
        el('li', { class: all && winners.includes(row) ? 'winner' : '' }, [
          el('span', { textContent: delegationLabel(s, row.delegationId) }),
          el('strong', { textContent: String(row.points) }),
        ]),
      ),
    ),
  ])
}

function doneView(s: ShowState, a: TvActions): HTMLElement {
  const rows = [...delegationTotals(s)].reverse()
  const again = el('button', { class: 'quiet', textContent: 'New show' })
  again.onclick = a.newShow
  return el('div', { class: 'stage' }, [
    el('h2', { textContent: 'Yolkavision 2027' }),
    el('h1', { textContent: 'Happy New Year!' }),
    el(
      'ol',
      { class: 'board' },
      rows.map((row, i) =>
        el('li', { class: i === 0 ? 'winner' : '' }, [
          el('span', { textContent: delegationLabel(s, row.delegationId) }),
          el('strong', { textContent: String(row.points) }),
        ]),
      ),
    ),
    again,
  ])
}

// --- frame -------------------------------------------------------------

export function renderTv(root: HTMLElement, m: TvModel, a: TvActions): void {
  const { state: s, view: v } = m
  let body: HTMLElement
  switch (v.kind) {
    case 'lobby':
      root.replaceChildren(lobby(m, a))
      return
    case 'done':
      body = doneView(s, a)
      break
    case 'intro':
      body = introView(s, v)
      break
    case 'question':
      body = question(s, v)
      break
    case 'court':
      body = courtView(s, v)
      break
    case 'collect':
      body = collect(s, v)
      break
    case 'gallery':
      body = gallery(s, v)
      break
    case 'portrait':
      body = portrait(s, v)
      break
    case 'freeze':
      body = freezeView(s, v)
      break
    case 'charades':
      body = charadesView(s, v)
      break
    case 'shake':
      body = shakeView(s, v)
      break
    case 'snowstorm':
      body = snowView(s, v)
      break
    case 'ceremony':
      body = ceremonyView(s, v)
      break
  }

  const drinkers = drinkersOf(v)
  const tool = (textContent: string, run: () => void) => {
    const b = el('button', { textContent })
    b.onclick = () => {
      b.blur() // or the next Space would press it again
      run()
    }
    return b
  }
  const tools = [tool('Pause (P)', a.togglePause), ...(m.testing ? [tool('Skip game (S)', a.skipGame)] : [])]
  const pausedCover = el('div', { class: 'paused', textContent: 'Paused. Press P or click to continue.' })
  pausedCover.onclick = a.togglePause
  const hideScores = v.kind === 'ceremony' || v.kind === 'done'
  root.replaceChildren(
    el('div', { class: 'timer' }, [el('div', { id: 'yv-timer' })]),
    body,
    ...(drinkers.length ? [el('div', { class: 'drink', textContent: `DRINK: ${names(s, drinkers)}` })] : []),
    ...(hideScores
      ? []
      : [
          el(
            'footer',
            {},
            [...delegationTotals(s)].reverse().map((row) =>
              el('span', {}, [`${delegationLabel(s, row.delegationId)} `, el('strong', { textContent: String(row.points) })]),
            ),
          ),
        ]),
    ...(v.kind !== 'done' ? [el('div', { class: 'tools' }, tools)] : []),
    ...(s.paused ? [pausedCover] : []),
  )
}

/** Moves the timer bar without redrawing the screen. `fraction` is the part of the stage that is left. */
export function setTimer(fraction: number | null): void {
  const bar = document.getElementById('yv-timer')
  if (bar) bar.style.width = fraction === null ? '0' : `${Math.round(Math.max(0, Math.min(1, fraction)) * 1000) / 10}%`
}
