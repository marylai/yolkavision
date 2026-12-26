import type { MediaId } from '../types'

// Photos and drawings from the phones. They are kept in this page's
// memory only: never saved, never uploaded anywhere.

export const MAX_MEDIA_BYTES = 400_000

interface Item {
  bytes: Uint8Array
  mime: 'image/jpeg' | 'image/png'
  url: string | null
}

const items = new Map<MediaId, Item>()
let counter = 0

/** The image type by its first bytes, or null when it is not a JPEG or PNG. */
export function sniff(bytes: Uint8Array): Item['mime'] | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  return null
}

/** Stores a picture and returns its id, or null when it is too large or not an image. */
export function putMedia(data: ArrayBuffer | Uint8Array): MediaId | null {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  if (bytes.length === 0 || bytes.length > MAX_MEDIA_BYTES) return null
  const mime = sniff(bytes)
  if (!mime) return null
  const id = `m${++counter}-${Math.random().toString(36).slice(2, 8)}`
  items.set(id, { bytes, mime, url: null })
  return id
}

/** A URL for an <img>, or null when the picture is unknown (after a reload, or a bot's). */
export function mediaUrl(id: MediaId | null): string | null {
  const item = id ? items.get(id) : undefined
  if (!item) return null
  item.url ??= URL.createObjectURL(new Blob([item.bytes as BlobPart], { type: item.mime }))
  return item.url
}

export function mediaBytes(id: MediaId | null): Uint8Array | null {
  return (id && items.get(id)?.bytes) || null
}
