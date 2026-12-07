import { CONFIG } from './config'
import { detectAll } from './detectors'
import { toPositions } from './enrich'
import { narrateHabit, narrateStrength, type Narration } from './narrate'
import type { HabitResult, Leg, Position } from './types'
import { round2, sum } from './util'

export interface Strength {
  label: string
  net: number
  trades: number
}

export interface Review {
  positions: Position[]
  all: HabitResult[]
  shown: { habit: HabitResult; text: Narration }[]
  insufficient: HabitResult[]
  strength: Strength | null
  strengthText: string
  totals: { trades: number; net: number; charges: number }
}

// The trader's best time-of-day window, so the review opens with something they do well.
export function findStrength(ps: Position[]): Strength | null {
  let best: Strength | null = null
  for (const w of CONFIG.strength.windows) {
    const inWin = ps.filter((p) => p.entryClock >= w.from && p.entryClock < w.to)
    if (inWin.length < CONFIG.strength.minTrades) continue
    const net = round2(sum(inWin.map((p) => p.netPnl)))
    if (net > 0 && (!best || net > best.net)) best = { label: w.label, net, trades: inWin.length }
  }
  return best
}

export function buildReview(legs: Leg[]): Review {
  const positions = toPositions(legs)
  const all = detectAll(positions)
  const shown = all
    .filter((h) => h.status === 'flagged')
    .sort((a, b) => a.costInr - b.costInr)
    .slice(0, CONFIG.maxHabitsShown)
    .map((habit) => ({ habit, text: narrateHabit(habit) }))
  const strength = findStrength(positions)
  return {
    positions,
    all,
    shown,
    insufficient: all.filter((h) => h.status === 'insufficient'),
    strength,
    strengthText: narrateStrength(strength),
    totals: {
      trades: positions.length,
      net: round2(sum(positions.map((p) => p.netPnl))),
      charges: round2(sum(positions.map((p) => p.charges))),
    },
  }
}
