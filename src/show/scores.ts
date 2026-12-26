import type { Delegation, Pid, Player } from './types'

/** Delegation totals, lowest first. Delegations without players are left out. */
export function totalsOf(players: Player[], delegations: Delegation[]): { delegationId: string; points: number }[] {
  return delegations
    .map((d) => {
      const members = players.filter((p) => p.delegationId === d.id)
      return { delegationId: d.id, points: members.reduce((sum, p) => sum + p.score, 0), size: members.length }
    })
    .filter((row) => row.size > 0)
    .sort((a, b) => a.points - b.points || a.delegationId.localeCompare(b.delegationId))
    .map(({ delegationId, points }) => ({ delegationId, points }))
}

export function addPoints(into: Record<Pid, number>, pid: Pid, n: number): void {
  into[pid] = (into[pid] ?? 0) + n
}
