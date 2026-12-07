import type { HabitResult, Leg } from '../engine/types'

// A deliberately separate, plain re-implementation of the ₹ maths, working straight from raw legs.
// If the engine and this disagree, one of them is wrong.

interface Strat {
  lots: number
  gross: number
  charges: number
  net: number
}

function strategies(legs: Leg[]): Map<string, Strat> {
  const m = new Map<string, Strat>()
  for (const l of legs) {
    const qty = l.lots * l.lot_size
    const gross = l.side === 'BUY' ? (l.exit_price - l.entry_price) * qty : (l.entry_price - l.exit_price) * qty
    const s = m.get(l.strategy_id) ?? { lots: 0, gross: 0, charges: 0, net: 0 }
    s.lots = Math.max(s.lots, l.lots)
    s.gross += gross
    s.charges += l.charges
    s.net = s.gross - s.charges
    m.set(l.strategy_id, s)
  }
  return m
}

function med(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b)
  const k = Math.floor(s.length / 2)
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2
}

export function independentCost(h: HabitResult, legs: Leg[]): number {
  const all = strategies(legs)
  const flagged = h.flaggedIds.map((id) => all.get(id)!)
  let total = 0
  switch (h.habitId) {
    case 'revenge_sizing': {
      const usual = med([...all.values()].map((s) => s.lots))
      for (const s of flagged) total += (s.net * (s.lots - usual)) / s.lots
      break
    }
    case 'holding_losers': {
      const typicalLoss = med([...all.values()].filter((s) => s.net <= 0).map((s) => s.net))
      for (const s of flagged) total += Math.min(0, s.net - typicalLoss)
      break
    }
    case 'cost_drag':
      for (const s of flagged) total -= s.charges
      break
    default:
      for (const s of flagged) total += s.net
  }
  return total
}
