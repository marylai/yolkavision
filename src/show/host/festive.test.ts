import { describe, expect, it } from 'vitest'
import { partyOf } from './festive'

describe('partyOf', () => {
  const gallery = { kind: 'gallery' as const, title: '', prompt: '', msLeft: 0, answered: [] }
  const rows = [{ delegationId: 'd1', points: 1 }, { delegationId: 'd2', points: 3 }]

  it('celebrates a voted selfie, but not the vote itself or an empty one', () => {
    expect(partyOf({ ...gallery, items: [{ media: 'm' }] })).toBeNull()
    expect(partyOf({ ...gallery, items: [{ media: 'm', owner: 'a', votes: 0 }] })).toBeNull()
    expect(partyOf({ ...gallery, items: [{ media: 'm', owner: 'a', votes: 2 }] })).toBe('small')
  })

  it('celebrates the shake when it is over', () => {
    expect(partyOf({ kind: 'shake', bottles: [], msLeft: 9, final: false })).toBeNull()
    expect(partyOf({ kind: 'shake', bottles: [], msLeft: 0, final: true })).toBe('small')
  })

  it('saves the big one for the last name of the ceremony', () => {
    expect(partyOf({ kind: 'ceremony', rows, revealed: 1 })).toBeNull()
    expect(partyOf({ kind: 'ceremony', rows, revealed: 2 })).toBe('big')
    expect(partyOf({ kind: 'done' })).toBeNull()
  })
})
