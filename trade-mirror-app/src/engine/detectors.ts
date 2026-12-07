import { CONFIG } from './config'
import type { HabitId, HabitResult, Position } from './types'
import { median, round2, sum } from './util'

// Shared gate: a habit needs enough occurrences AND enough ₹ cost, otherwise it's "not enough data".
function finish(
  habitId: HabitId,
  flagged: Position[],
  part: (p: Position) => number, // this position's share of the habit's ₹ cost
  facts: Record<string, number>,
  isEstimate = false,
): HabitResult {
  const perPosition: Record<string, number> = {}
  for (const p of flagged) perPosition[p.id] = part(p)
  const cost = round2(sum(Object.values(perPosition)))
  const ids = flagged.map((p) => p.id)
  if (flagged.length === 0 || cost >= 0) {
    return { habitId, status: 'clear', flaggedIds: [], costInr: 0, perPosition: {}, isEstimate, facts }
  }
  const enough = flagged.length >= CONFIG.minOccurrences && -cost >= CONFIG.minCostInr
  return {
    habitId,
    status: enough ? 'flagged' : 'insufficient',
    flaggedIds: ids,
    costInr: cost,
    perPosition,
    isEstimate,
    facts: { ...facts, count: flagged.length, cost: Math.round(-cost) },
  }
}

// Bigger-than-usual size within N minutes of a loss. Cost counts only the extra size, wins included.
export function revengeSizing(ps: Position[]): HabitResult {
  const { windowMin, sizeMultiple } = CONFIG.revenge
  const usual = median(ps.map((p) => p.lots))
  const flagged = ps.filter(
    (p) => p.minsSinceLastLoss !== null && p.minsSinceLastLoss <= windowMin && p.lots >= sizeMultiple * usual,
  )
  const avgLots = flagged.length ? Math.round(sum(flagged.map((p) => p.lots)) / flagged.length) : 0
  return finish('revenge_sizing', flagged, (p) => (p.netPnl * (p.lots - usual)) / p.lots, { usualLots: usual, avgLots, windowMin })
}

// Cheap out-of-the-money single-leg buys on expiry day. Spreads are excluded: their cheap leg is a hedge.
export function expiryLottery(ps: Position[]): HabitResult {
  const { minOtmPct, maxPremium } = CONFIG.expiryLottery
  const flagged = ps.filter(
    (p) =>
      !p.multiLeg &&
      p.side === 'BUY' &&
      p.isExpiryDay &&
      (p.otmPct ?? 0) >= minOtmPct &&
      (p.premium ?? Infinity) <= maxPremium,
  )
  const losers = flagged.filter((p) => !p.isWin).length
  return finish('expiry_lottery', flagged, (p) => p.netPnl, { losers, maxPremium })
}

// Losers held far longer than winners. Cost is an estimate: only the loss beyond the trader's median loss.
export function holdingLosers(ps: Position[]): HabitResult {
  const { holdMultiple, minWins, minLosses } = CONFIG.holdingLosers
  const wins = ps.filter((p) => p.isWin)
  const losses = ps.filter((p) => !p.isWin)
  if (wins.length < minWins || losses.length < minLosses) {
    return { habitId: 'holding_losers', status: 'insufficient', flaggedIds: [], costInr: 0, perPosition: {}, isEstimate: true, facts: {} }
  }
  const winHold = median(wins.map((p) => p.holdMin))
  const lossHold = median(losses.map((p) => p.holdMin))
  const ratio = winHold > 0 ? lossHold / winHold : 0
  if (ratio < holdMultiple) {
    return { habitId: 'holding_losers', status: 'clear', flaggedIds: [], costInr: 0, perPosition: {}, isEstimate: true, facts: {} }
  }
  const medianLoss = median(losses.map((p) => p.netPnl))
  const flagged = losses.filter((p) => p.holdMin > holdMultiple * winHold)
  return finish(
    'holding_losers',
    flagged,
    (p) => Math.min(0, p.netPnl - medianLoss),
    { ratio: Math.round(ratio * 10) / 10, winHold: Math.round(winHold), lossHold: Math.round(lossHold) },
    true,
  )
}

// Positions opened after the Nth of the day, when those positions lose money overall.
export function overtrading(ps: Position[]): HabitResult {
  const n = CONFIG.overtrading.afterTradeN
  const flagged = ps.filter((p) => p.dayRank > n)
  const daysCount = new Set(flagged.map((p) => p.date)).size
  return finish('overtrading', flagged, (p) => p.netPnl, { afterN: n, days: daysCount })
}

// Trades that made money before charges but lost after them. Cost = charges on those trades.
export function costDrag(ps: Position[]): HabitResult {
  const flagged = ps.filter((p) => p.grossPnl >= 0 && p.grossPnl < p.charges)
  return finish('cost_drag', flagged, (p) => -p.charges, {})
}

export const DETECTORS = [revengeSizing, expiryLottery, holdingLosers, overtrading, costDrag]

export const detectAll = (ps: Position[]) => DETECTORS.map((d) => d(ps))
