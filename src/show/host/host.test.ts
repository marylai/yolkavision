import { describe, expect, it } from 'vitest'
import { newShow, reduce } from '../engine'
import { MAX_MEDIA_BYTES, putMedia, sniff } from './media'
import { clearShow, loadShow, saveShow } from './store'

function fakeBox() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('store', () => {
  it('round-trips a show and marks everyone disconnected', () => {
    const box = fakeBox()
    let s = newShow('ABCD', 5)
    s = reduce(s, { type: 'join', pid: 'p1' })
    s = reduce(s, { type: 'profile', pid: 'p1', name: 'Anna' })
    saveShow(s, box)
    const loaded = loadShow('ABCD', box)
    expect(loaded?.players.p1).toMatchObject({ name: 'Anna', connected: false })
    expect(loaded?.seed).toBe(5)
  })

  it('returns null for another room, for nothing saved and for corrupt data', () => {
    const box = fakeBox()
    expect(loadShow('ABCD', box)).toBeNull()
    saveShow(newShow('ABCD', 1), box)
    expect(loadShow('WXYZ', box)).toBeNull()
    box.setItem('yv-show', '{not json')
    expect(loadShow('ABCD', box)).toBeNull()
    box.setItem('yv-show', '{"version":1,"room":"ABCD"}')
    expect(loadShow('ABCD', box)).toBeNull()
  })

  it('clearShow removes the save', () => {
    const box = fakeBox()
    saveShow(newShow('ABCD', 1), box)
    clearShow(box)
    expect(loadShow('ABCD', box)).toBeNull()
  })
})

describe('media', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  it('recognises JPEG and PNG by their first bytes', () => {
    expect(sniff(jpeg)).toBe('image/jpeg')
    expect(sniff(png)).toBe('image/png')
    expect(sniff(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull()
  })

  it('accepts small pictures and gives each its own id', () => {
    const a = putMedia(jpeg)
    const b = putMedia(png.buffer)
    expect(a).toBeTruthy()
    expect(b).toBeTruthy()
    expect(a).not.toBe(b)
  })

  it('rejects oversized, empty and non-image data', () => {
    const huge = new Uint8Array(MAX_MEDIA_BYTES + 1)
    huge.set(jpeg)
    expect(putMedia(huge)).toBeNull()
    expect(putMedia(new Uint8Array(0))).toBeNull()
    expect(putMedia(new TextEncoder().encode('hello there'))).toBeNull()
  })
})
