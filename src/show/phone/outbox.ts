// The picture on its way to the TV. Opening the camera app can cut the
// connection, so a picture is kept and sent again until the TV confirms it.
// It also survives a reload of the phone page.

export interface Parcel {
  /** Names this parcel in the TV's confirmation. */
  n: string
  bytes: Uint8Array
  meta: Record<string, string>
}

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface Outbox {
  /** Replaces whatever was waiting. */
  put(bytes: Uint8Array, meta: Record<string, string>): void
  /** Tries to send what is waiting. */
  flush(): void
  /** The TV confirmed or refused parcel `n`. Returns true when it was the one waiting. */
  settle(n: string): boolean
  drop(): void
  waiting(): Parcel | null
}

const MAX_AGE_MS = 120_000

export function makeOutbox(key: string, send: (p: Parcel) => void, box: Box = sessionStorage, now = Date.now): Outbox {
  let parcel = load()

  function load(): Parcel | null {
    try {
      const saved = JSON.parse(box.getItem(key) ?? 'null') as { n: string; b64: string; meta: Record<string, string>; at: number } | null
      if (!saved || now() - saved.at > MAX_AGE_MS) return null
      return { n: saved.n, meta: saved.meta, bytes: Uint8Array.from(atob(saved.b64), (c) => c.charCodeAt(0)) }
    } catch {
      return null
    }
  }

  function forget(): void {
    parcel = null
    try {
      box.removeItem(key)
    } catch {
      // Storage blocked: nothing was saved either.
    }
  }

  return {
    put(bytes, meta) {
      parcel = { n: Math.random().toString(36).slice(2, 10), bytes, meta }
      try {
        let text = ''
        for (const b of bytes) text += String.fromCharCode(b)
        box.setItem(key, JSON.stringify({ n: parcel.n, b64: btoa(text), meta, at: now() }))
      } catch {
        // Storage full or blocked: it still goes out unless the page reloads.
      }
      send(parcel)
    },
    flush: () => parcel && send(parcel),
    settle(n) {
      if (parcel?.n !== n) return false
      forget()
      return true
    },
    drop: forget,
    waiting: () => parcel,
  }
}
