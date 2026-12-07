import { makeRng, type Rng } from '../data/rng'
import { CONFIG } from '../engine/config'
import { buildReview } from '../engine/review'
import { evaluate, suggestRule, type OrderContext, type OrderDraft } from '../engine/rules'
import type { Leg, OptionType } from '../engine/types'
import { estimateCharges, formatInr } from '../engine/util'
import { advisoryMatches, harshMatches } from './compliance'
import { independentCost } from './independent'
import type { EvalRow } from './runEvals'

// Fuzz test: hundreds of random tradebooks (fixed seed, so any failure can be replayed),
// checked against rules that must hold for every possible input, not just the 8 sample traders.

export const FUZZ_BOOKS = 500
const SEED = 20261030
const LOT = CONFIG.lotSize.NIFTY
// The independent check sums unrounded legs; the engine rounds each position to the paisa.
// Allow that rounding to add up: ₹0.01 per position, never less than ₹1.
const tolerance = (positions: number) => Math.max(1, 0.01 * positions)

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

export function randomBook(rng: Rng): Leg[] {
  const legs: Leg[] = []
  let n = 0
  const days = rng.int(1, 20)
  // Half the books lean towards habit-shaped trades; purely uniform books rarely trigger some habits.
  const heavy = rng.chance(0.5)
  for (let d = 1; d <= days; d++) {
    const date = `2026-10-${pad(d)}`
    const expiry = rng.chance(heavy ? 0.6 : 0.3) ? date : `2026-10-${pad(Math.min(31, d + rng.int(1, 6)))}`
    const spot = rng.range(24000, 26000)
    for (let k = 0, trades = rng.int(0, 9); k < trades; k++) {
      n++
      const strategy = `F${n}`
      const entry = 9 * 60 + 15 + rng.int(0, 330)
      const longHold = heavy && rng.chance(0.4)
      const exit = Math.min(entry + (longHold ? rng.int(60, 200) : rng.int(1, 200)), 15 * 60 + 29)
      const lots = rng.int(1, 6)
      const type: OptionType = rng.chance(0.5) ? 'CE' : 'PE'
      const cheap = heavy && rng.chance(0.4)
      const away = cheap ? rng.int(3, 8) * 50 : rng.int(-8, 8) * 50
      const strike = Math.round(spot / 50) * 50 + (type === 'CE' ? away : -away)
      const legSpecs: [Leg['side'], number, number][] = []
      const prem = cheap ? rng.range(2, 30) : rng.range(2, 250)
      const tiny = heavy && rng.chance(0.3)
      const factor = () => (tiny ? rng.range(1, 1.004) : longHold ? rng.range(0.05, 0.9) : rng.range(0.05, 2.5))
      legSpecs.push([rng.chance(0.85) ? 'BUY' : 'SELL', strike, prem])
      if (rng.chance(0.2)) legSpecs.push(['SELL', strike + (type === 'CE' ? 200 : -200), prem * rng.range(0.2, 0.6)])
      legSpecs.forEach(([side, k2, p], j) => {
        const entryPrice = Math.round(p * 100) / 100
        const exitPrice = Math.max(0.05, Math.round(p * factor() * 100) / 100)
        legs.push({
          trade_id: `${strategy}-${j}`,
          strategy_id: strategy,
          underlying: 'NIFTY',
          option_type: type,
          strike: k2,
          expiry,
          side,
          lots,
          lot_size: LOT,
          entry_time: `${date} ${clock(entry)}`,
          exit_time: `${date} ${clock(exit)}`,
          entry_price: entryPrice,
          exit_price: exitPrice,
          charges: estimateCharges(entryPrice, exitPrice, lots * LOT),
          spot_at_entry: Math.round(spot),
        })
      })
    }
  }
  return legs
}

interface Invariant {
  name: string
  failures: number
  firstFailure?: string
}

export function runFuzz(books = FUZZ_BOOKS) {
  const rng = makeRng(SEED)
  const inv: Record<string, Invariant> = {}
  const check = (name: string, ok: boolean, detail: () => string) => {
    const i = (inv[name] ??= { name, failures: 0 })
    if (!ok) {
      i.failures++
      i.firstFailure ??= detail()
    }
  }

  for (let b = 0; b < books; b++) {
    const legs = randomBook(rng)
    let review
    try {
      review = buildReview(legs)
      check('Never crashes', true, () => '')
    } catch (e) {
      check('Never crashes', false, () => `book ${b}: ${String(e)}`)
      continue
    }
    const multi = new Set(review.positions.filter((p) => p.multiLeg).map((p) => p.id))
    for (const h of review.all) {
      check('No habit ever shows a positive cost', h.costInr <= 0, () => `book ${b}: ${h.habitId} ${h.costInr}`)
      if (h.flaggedIds.length) {
        const indep = independentCost(h, legs)
        check(
          'Every ₹ cost matches an independent recalculation',
          Math.abs(indep - h.costInr) <= tolerance(review.positions.length),
          () => `book ${b}: ${h.habitId} engine ${h.costInr} vs ${indep.toFixed(2)}`,
        )
      }
      if (h.status === 'flagged')
        check(
          'Nothing is flagged on too little data',
          h.flaggedIds.length >= CONFIG.minOccurrences && -h.costInr >= CONFIG.minCostInr,
          () => `book ${b}: ${h.habitId} n=${h.flaggedIds.length} cost=${h.costInr}`,
        )
    }
    const lottery = review.all.find((h) => h.habitId === 'expiry_lottery')!
    check('A hedged spread is never called a cheap expiry-day buy', lottery.flaggedIds.every((id) => !multi.has(id)), () => `book ${b}`)
    const costs = review.shown.map((s) => s.habit.costInr)
    check(
      'At most 3 habits, ranked by ₹ cost',
      costs.length <= CONFIG.maxHabitsShown && costs.every((c, i) => i === 0 || c >= costs[i - 1]),
      () => `book ${b}: ${costs.join(', ')}`,
    )
    for (const { habit, text } of review.shown) {
      const t = `${text.title} ${text.body}`
      check('The text shows the computed ₹ cost', text.body.includes(formatInr(habit.costInr)), () => `book ${b}: ${habit.habitId}`)
      check('No advice or blame in any text', advisoryMatches(t).length + harshMatches(t).length === 0, () => `book ${b}: ${t}`)
    }

    // Random orders against this book's own suggested rules.
    const rules = review.shown.map((s) => suggestRule(s.habit))
    const ctx: OrderContext = {
      clock: clock(9 * 60 + 15 + rng.int(0, 375)),
      isExpiryDay: rng.chance(0.5),
      spot: 25000,
      minsSinceLastLoss: rng.chance(0.5) ? rng.int(0, 90) : null,
      tradesToday: rng.int(0, 12),
    }
    const order: OrderDraft = {
      optionType: rng.chance(0.5) ? 'CE' : 'PE',
      side: 'BUY',
      strike: 25000 + rng.int(-8, 8) * 50,
      lots: rng.int(1, 10),
      premium: rng.range(2, 250),
      intent: 'open',
    }
    for (const intent of ['exit', 'hedge'] as const) {
      const r = evaluate({ ...order, intent }, ctx, rules, LOT)
      check('Exits and hedges are never checked', !r.checked && r.warnings.length === 0, () => `book ${b}: ${intent}`)
    }
    check('No rules on, no warnings', evaluate(order, ctx, [], LOT).warnings.length === 0, () => `book ${b}`)
  }
  return Object.values(inv)
}

export function fuzzEvals(): EvalRow[] {
  return runFuzz().map((i) => ({
    category: 'Fuzz',
    name: `${FUZZ_BOOKS} random tradebooks: ${i.name}`,
    expected: '0 failures',
    actual: i.failures ? `${i.failures} failures (first: ${i.firstFailure})` : '0 failures',
    pass: i.failures === 0,
  }))
}
