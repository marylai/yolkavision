import { describe, expect, it } from 'vitest'
import { keyIn, unlock } from './pack'

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')

async function lock(value: unknown): Promise<{ pack: ArrayBuffer; key: string }> {
  const raw = crypto.getRandomValues(new Uint8Array(32))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const secret = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, secret, new TextEncoder().encode(JSON.stringify(value)))
  const pack = new Uint8Array(12 + body.byteLength)
  pack.set(iv)
  pack.set(new Uint8Array(body), 12)
  return { pack: pack.buffer, key: b64url(raw) }
}

describe('the locked picture pack', () => {
  it('opens with its key', async () => {
    const { pack, key } = await lock({ anna: 'data:image/jpeg;base64,AA' })
    expect(keyIn(`#pics=${key}`)).toBe(key)
    expect(await unlock(pack, key)).toEqual({ anna: 'data:image/jpeg;base64,AA' })
  })

  it('stays shut with another key', async () => {
    const { pack } = await lock({ anna: 'x' })
    const { key } = await lock({})
    await expect(unlock(pack, key)).rejects.toThrow()
  })

  it('finds no key in an ordinary link', () => {
    expect(keyIn('')).toBeNull()
    expect(keyIn('#pics=short')).toBeNull()
  })
})
