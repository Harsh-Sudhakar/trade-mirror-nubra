import type { Leg, Position } from './types'
import { clockPart, datePart, round2, sum, toMinutes } from './util'

export function legGrossPnl(l: Leg): number {
  const dir = l.side === 'BUY' ? 1 : -1
  return (l.exit_price - l.entry_price) * l.lots * l.lot_size * dir
}

function otmPct(l: Leg): number {
  return l.option_type === 'CE'
    ? (l.strike - l.spot_at_entry) / l.spot_at_entry
    : (l.spot_at_entry - l.strike) / l.spot_at_entry
}

// Groups legs by strategy_id so a hedge leg is never judged on its own, then derives per-position fields.
export function toPositions(legs: Leg[]): Position[] {
  const groups = new Map<string, Leg[]>()
  for (const l of legs) {
    const g = groups.get(l.strategy_id)
    if (g) g.push(l)
    else groups.set(l.strategy_id, [l])
  }

  const positions: Position[] = [...groups.entries()].map(([id, ls]) => {
    const entryMin = Math.min(...ls.map((l) => toMinutes(l.entry_time)))
    const exitMin = Math.max(...ls.map((l) => toMinutes(l.exit_time)))
    const first = ls.reduce((a, b) => (toMinutes(a.entry_time) <= toMinutes(b.entry_time) ? a : b))
    const grossPnl = round2(sum(ls.map(legGrossPnl)))
    const charges = round2(sum(ls.map((l) => l.charges)))
    const netPnl = round2(grossPnl - charges)
    const multiLeg = ls.length > 1
    return {
      id,
      legs: ls,
      multiLeg,
      underlying: first.underlying,
      side: multiLeg ? 'MULTI' : first.side,
      lots: Math.max(...ls.map((l) => l.lots)),
      date: datePart(first.entry_time),
      entryClock: clockPart(first.entry_time),
      entryMin,
      exitMin,
      holdMin: exitMin - entryMin,
      grossPnl,
      charges,
      netPnl,
      isWin: netPnl > 0,
      isExpiryDay: datePart(first.entry_time) === first.expiry,
      otmPct: multiLeg ? null : otmPct(first),
      premium: multiLeg ? null : first.entry_price,
      dayRank: 0,
      minsSinceLastLoss: null,
    }
  })

  positions.sort((a, b) => a.entryMin - b.entryMin)

  const perDay = new Map<string, number>()
  for (const p of positions) {
    const n = (perDay.get(p.date) ?? 0) + 1
    perDay.set(p.date, n)
    p.dayRank = n
  }

  for (const p of positions) {
    let lastLossExit: number | null = null
    for (const q of positions) {
      if (q === p || q.isWin || q.exitMin > p.entryMin) continue
      if (lastLossExit === null || q.exitMin > lastLossExit) lastLossExit = q.exitMin
    }
    p.minsSinceLastLoss = lastLossExit === null ? null : p.entryMin - lastLossExit
  }

  return positions
}
