import type { Ctx, Pid, Staged } from '../types'

export function msLeft(s: Staged, ctx: Ctx): number {
  return Math.max(0, s.deadline - ctx.now)
}

export function connectedPids(ctx: Ctx): Pid[] {
  return ctx.players.filter((p) => p.connected).map((p) => p.pid)
}

/** True when there is someone to wait for and every one of them is in `done`. */
export function allIn(pids: Pid[], done: Record<Pid, unknown>): boolean {
  return pids.length > 0 && pids.every((pid) => pid in done)
}

export function nameOf(ctx: Ctx, pid: Pid): string {
  return ctx.players.find((p) => p.pid === pid)?.name ?? '?'
}

export const LOOK_AT_TV = { kind: 'wait', text: 'Look at the TV.' } as const
