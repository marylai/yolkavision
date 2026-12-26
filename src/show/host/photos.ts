import { BAR_BOOK } from '../content/barBook'
import { FURNITURE } from '../content/furniture'
import { MAX_MEDIA_BYTES, sniff } from './media'

// Pictures for Meet the Furniture and Gay Bar or Christian Book?, read
// from the show-photos folder on the PC.
// They are kept in this browser's storage, so they survive a reload, and
// never leave the PC.

const KEY = 'yv-furniture'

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

export function loadPhotos(): void {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof saved !== 'object' || saved === null) return
    photos = Object.fromEntries(
      Object.entries(saved).filter(([id, url]) => itemOf(`${id}.jpg`) && typeof url === 'string' && url.startsWith('data:image/')),
    )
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
  try {
    localStorage.setItem(KEY, JSON.stringify(photos))
  } catch {
    // Storage full or blocked: the photos still work until a reload.
  }
}
