import { BAR_BOOK } from '../content/barBook'
import { FURNITURE } from '../content/furniture'
import { MAX_MEDIA_BYTES, sniff } from './media'
import { keyIn, unlock } from './pack'

// Pictures for Meet the Furniture and Gay Bar or Christian Book?, read
// from the locked pack on the site (the laptop's link carries the key) or
// from the show-photos folder on the PC.
// They are kept in this browser's storage, so they survive a reload.

const KEY = 'yv-furniture'
const PACK_KEY = 'yv-pics-key'

/** Every item that can have a picture. Ids are unique across both rounds. */
export const PICTURE_IDS = [...FURNITURE, ...BAR_BOOK].map((x) => x.id)

let photos: Record<string, string> = {}

/** The quiz item a file belongs to, by its name, or null. */
export function itemOf(fileName: string): string | null {
  const match = /^(.+)\.(jpe?g|png)$/i.exec(fileName)
  const id = match?.[1].toLowerCase()
  return id && PICTURE_IDS.includes(id) ? id : null
}

export const photoIds = (): string[] => Object.keys(photos)
export const photoUrl = (id: string): string | null => photos[id] ?? null

function usable(saved: unknown): Record<string, string> {
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(
    Object.entries(saved).filter(([id, url]) => itemOf(`${id}.jpg`) && typeof url === 'string' && url.startsWith('data:image/')),
  )
}

function savePhotos(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(photos))
  } catch {
    // Storage full or blocked: the photos still work until a reload.
  }
}

/** Remembers the key from the laptop's link and takes it out of the address, which the TV shows. */
export function takeKey(): void {
  const key = keyIn(location.hash)
  if (!key) return
  try {
    localStorage.setItem(PACK_KEY, key)
    history.replaceState(null, '', location.pathname + location.search)
  } catch {
    // Storage blocked: the key stays in the address and is read from there.
  }
}

/** True if this browser has the key and pictures are missing. */
export function packWaits(): boolean {
  return packKey() !== null && PICTURE_IDS.some((id) => !photos[id])
}

function packKey(): string | null {
  try {
    return keyIn(location.hash) ?? localStorage.getItem(PACK_KEY)
  } catch {
    return keyIn(location.hash)
  }
}

/** Downloads and opens the locked pack. Rejects if that fails. */
export async function loadPack(): Promise<void> {
  const response = await fetch('pictures.bin')
  if (!response.ok) throw new Error(`pictures.bin: ${response.status}`)
  photos = { ...usable(await unlock(await response.arrayBuffer(), packKey() ?? '')), ...photos }
  savePhotos()
}

export function loadPhotos(): void {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    photos = usable(saved)
  } catch {
    photos = {}
  }
}

const dataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

/** Takes the usable photos out of the picked folder; ignores everything else. */
export async function addPhotos(files: File[]): Promise<void> {
  for (const file of files) {
    const id = itemOf(file.name)
    if (!id || file.size > MAX_MEDIA_BYTES) continue
    if (!sniff(new Uint8Array(await file.slice(0, 8).arrayBuffer()))) continue
    photos = { ...photos, [id]: await dataUrl(file) }
  }
  savePhotos()
}
