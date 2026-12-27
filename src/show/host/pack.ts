// The locked picture pack (public/pictures.bin, made by scripts/pack-photos.mjs):
// 12 bytes of iv, then AES-GCM over a JSON object of item id -> data URL.
// The key comes in the laptop's link, after "#pics=".

export function keyIn(hash: string): string | null {
  return /^#pics=([\w-]{43})$/.exec(hash)?.[1] ?? null
}

/** Opens the pack. Rejects if the key is wrong or the file is damaged. */
export async function unlock(pack: ArrayBuffer, key: string): Promise<unknown> {
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const secret = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: pack.slice(0, 12) }, secret, pack.slice(12))
  return JSON.parse(new TextDecoder().decode(plain))
}
