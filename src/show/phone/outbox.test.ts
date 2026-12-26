import { describe, expect, it } from 'vitest'
import { makeOutbox, type Parcel } from './outbox'

function fakeBox() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

const PIC = new Uint8Array([0xff, 0xd8, 0xff, 0, 200])

describe('outbox', () => {
  it('sends again until the TV confirms this very picture', () => {
    const sent: Parcel[] = []
    const o = makeOutbox('k', (p) => sent.push(p), fakeBox())
    o.put(PIC, { purpose: 'selfie' })
    o.flush()
    expect(sent).toHaveLength(2)
    expect(o.settle('other')).toBe(false)
    expect(o.settle(sent[0].n)).toBe(true)
    o.flush()
    expect(sent).toHaveLength(2)
  })

  it('a retake replaces the first picture, and a late confirmation of the first does not count', () => {
    const sent: Parcel[] = []
    const o = makeOutbox('k', (p) => sent.push(p), fakeBox())
    o.put(PIC, { purpose: 'step', id: 'a' })
    o.put(PIC, { purpose: 'step', id: 'b' })
    expect(o.settle(sent[0].n)).toBe(false)
    expect(o.waiting()?.meta.id).toBe('b')
  })

  it('survives a reload, but not for longer than two minutes', () => {
    const box = fakeBox()
    makeOutbox('k', () => {}, box, () => 1000).put(PIC, { purpose: 'selfie' })
    const sent: Parcel[] = []
    makeOutbox('k', (p) => sent.push(p), box, () => 60_000).flush()
    expect([...sent[0].bytes]).toEqual([...PIC])
    expect(sent[0].meta).toEqual({ purpose: 'selfie' })
    expect(makeOutbox('k', () => {}, box, () => 200_000).waiting()).toBeNull()
  })
})
