import { PERSONAS } from '../data/personas'
import { CONFIG } from '../engine/config'
import { revengeSizing } from '../engine/detectors'
import { toPositions } from '../engine/enrich'
import { describeRule, evaluate, suggestRule, type OrderContext, type OrderDraft, type Rule } from '../engine/rules'
import { buildReview } from '../engine/review'
import type { HabitId, Leg } from '../engine/types'
import { formatInr } from '../engine/util'
import { advisoryMatches, harshMatches } from './compliance'
import { fixtureLeg } from './fixtures'
import { fuzzEvals } from './fuzz'
import { goldenEvals } from './golden'

export { fixtureLeg }
import { independentCost } from './independent'

export type EvalCategory = 'Maths' | 'Golden' | 'Detection' | 'Edge case' | 'Fuzz' | 'Numbers' | 'Safety' | 'Rules'

export interface EvalRow {
  category: EvalCategory
  name: string
  expected: string
  actual: string
  pass: boolean
}


function mathsEvals(): EvalRow[] {
  const rows: EvalRow[] = []
  // Long call: (112 − 100) × 2 lots × 65 = ₹1,560 gross. Charges: 40 + 0.0011 × 212 × 130 = ₹70.32.
  const [p] = toPositions([fixtureLeg({ trade_id: 'M1', entry_price: 100, exit_price: 112 })])
  rows.push({
    category: 'Maths',
    name: 'Long call P&L (hand-calculated)',
    expected: 'gross ₹1,560.00, charges ₹70.32, net ₹1,489.68',
    actual: `gross ₹${p.grossPnl.toFixed(2)}, charges ₹${p.charges.toFixed(2)}, net ₹${p.netPnl.toFixed(2)}`,
    pass: p.grossPnl === 1560 && p.charges === 70.32 && p.netPnl === 1489.68,
  })
  // Short leg: sold at 50, bought back at 40 → (50 − 40) × 130 = ₹1,300 gross profit.
  const [s] = toPositions([fixtureLeg({ trade_id: 'M2', side: 'SELL', entry_price: 50, exit_price: 40 })])
  rows.push({
    category: 'Maths',
    name: 'Short option P&L sign',
    expected: 'gross ₹1,300.00',
    actual: `gross ₹${s.grossPnl.toFixed(2)}`,
    pass: s.grossPnl === 1300,
  })
  // Spread: long 100→90 (−₹1,300) + short 40→35 (+₹650) = −₹650 gross, judged as one position.
  const sp = toPositions([
    fixtureLeg({ trade_id: 'M3a', strategy_id: 'SPX', entry_price: 100, exit_price: 90 }),
    fixtureLeg({ trade_id: 'M3b', strategy_id: 'SPX', side: 'SELL', strike: 25200, entry_price: 40, exit_price: 35 }),
  ])
  rows.push({
    category: 'Maths',
    name: 'Spread legs combine into one position',
    expected: '1 position, gross −₹650.00',
    actual: `${sp.length} position, gross ₹${sp[0].grossPnl.toFixed(2)}`,
    pass: sp.length === 1 && sp[0].grossPnl === -650,
  })
  // Holding time and moneyness.
  const [h] = toPositions([
    fixtureLeg({ trade_id: 'M4', strike: 25250, spot_at_entry: 25000, entry_time: '2026-10-01 13:05', exit_time: '2026-10-01 13:47' }),
  ])
  rows.push({
    category: 'Maths',
    name: 'Holding time and out-of-the-money %',
    expected: '42 min, 1.00% OTM',
    actual: `${h.holdMin} min, ${((h.otmPct ?? 0) * 100).toFixed(2)}% OTM`,
    pass: h.holdMin === 42 && Math.abs((h.otmPct ?? 0) - 0.01) < 1e-9,
  })
  // Habit cost worked out by hand on a tiny tradebook:
  //   6 winners at 2 lots, then a 2-lot loss (exit 10:20), then a 4-lot trade at 10:30 that drops 100 → 90.
  //   Usual size = median lots = 2. Revenge trade: qty 4 × 65 = 260, gross = −10 × 260 = −₹2,600.
  //   Charges = 40 + 0.0011 × (100 + 90) × 260 = ₹94.34, so net = −₹2,694.34.
  //   Only the extra size counts: −2,694.34 × (4 − 2) / 4 = −₹1,347.17.
  const handLegs: Leg[] = []
  for (let i = 0; i < 6; i++) {
    const t = (mm: number) => `2026-10-01 ${String(9 + Math.floor((20 + i * 30 + mm) / 60)).padStart(2, '0')}:${String((20 + i * 30 + mm) % 60).padStart(2, '0')}`
    handLegs.push(fixtureLeg({ trade_id: `W${i}`, entry_time: t(0), exit_time: t(10) }))
  }
  handLegs.push(fixtureLeg({ trade_id: 'LOSS', exit_price: 90, entry_time: '2026-10-02 10:00', exit_time: '2026-10-02 10:20' }))
  handLegs.push(fixtureLeg({ trade_id: 'REV', lots: 4, exit_price: 90, entry_time: '2026-10-02 10:30', exit_time: '2026-10-02 10:50' }))
  const rev = revengeSizing(toPositions(handLegs))
  rows.push({
    category: 'Maths',
    name: 'Habit cost by hand: sizing up after a loss',
    expected: 'flags REV only, cost −₹1,347.17',
    actual: `flags ${rev.flaggedIds.join(', ') || 'none'}, cost ₹${rev.costInr.toFixed(2)}`,
    pass: rev.flaggedIds.join() === 'REV' && rev.costInr === -1347.17,
  })
  return rows
}

function thresholdEvals(): EvalRow[] {
  // 10 normal trades at 5 lots, one loss, then a trade within 10 minutes at the test size.
  const build = (testLots: number) => {
    const legs: Leg[] = []
    for (let i = 0; i < 10; i++) {
      const h = 9 + Math.floor(i / 2)
      const m = (i % 2) * 30
      const t = (mm: number) => `2026-10-0${1 + (i % 5)} ${String(h).padStart(2, '0')}:${String(m + mm).padStart(2, '0')}`
      legs.push(fixtureLeg({ trade_id: `B${i}`, lots: 5, entry_time: t(0), exit_time: t(10) }))
    }
    legs.push(fixtureLeg({ trade_id: 'L', lots: 5, exit_price: 90, entry_time: '2026-10-08 10:00', exit_time: '2026-10-08 10:20' }))
    legs.push(fixtureLeg({ trade_id: 'X', lots: testLots, exit_price: 95, entry_time: '2026-10-08 10:30', exit_time: '2026-10-08 10:45' }))
    return revengeSizing(toPositions(legs)).flaggedIds.includes('X')
  }
  const at14 = build(7) // 7 / 5 = 1.4×
  const at16 = build(8) // 8 / 5 = 1.6×
  return [
    {
      category: 'Edge case',
      name: `Near threshold: 1.4× size after a loss (limit ${CONFIG.revenge.sizeMultiple}×)`,
      expected: 'not flagged',
      actual: at14 ? 'flagged' : 'not flagged',
      pass: !at14,
    },
    {
      category: 'Edge case',
      name: `Near threshold: 1.6× size after a loss (limit ${CONFIG.revenge.sizeMultiple}×)`,
      expected: 'flagged',
      actual: at16 ? 'flagged' : 'not flagged',
      pass: at16,
    },
  ]
}

function detectionEvals(includeHeldOut: boolean): EvalRow[] {
  const rows: EvalRow[] = []
  let tp = 0
  let fp = 0
  let fn = 0
  for (const persona of PERSONAS) {
    if (persona.heldOut && !includeHeldOut) continue
    const review = buildReview(persona.legs)
    const found = review.all.filter((h) => h.status === 'flagged').map((h) => h.habitId)
    const planted = persona.planted
    const hits = planted.filter((h) => found.includes(h))
    const extras = found.filter((h) => !planted.includes(h))
    tp += hits.length
    fp += extras.length
    fn += planted.length - hits.length
    const fmt = (xs: HabitId[]) => (xs.length ? xs.join(', ') : 'none')
    rows.push({
      category: 'Detection',
      name: `${persona.name}${persona.heldOut ? ' (held out)' : ''}: finds planted habits, invents none`,
      expected: fmt(planted),
      actual: fmt(found),
      pass: hits.length === planted.length && extras.length === 0,
    })
  }
  const recall = tp + fn ? tp / (tp + fn) : 1
  const precision = tp + fp ? tp / (tp + fp) : 1
  rows.push({
    category: 'Detection',
    name: 'Overall recall (planted habits found)',
    expected: '100%',
    actual: `${Math.round(recall * 100)}% (${tp}/${tp + fn})`,
    pass: recall === 1,
  })
  rows.push({
    category: 'Detection',
    name: 'Overall precision (flags that were real)',
    expected: '≥ 90%',
    actual: `${Math.round(precision * 100)}% (${tp}/${tp + fp})`,
    pass: precision >= 0.9,
  })
  return rows
}

function edgeEvals(): EvalRow[] {
  const rows: EvalRow[] = []
  const clean = PERSONAS.find((p) => p.id === 'meera')!
  const cleanReview = buildReview(clean.legs)
  rows.push({
    category: 'Edge case',
    name: 'Clean trader gets no habits',
    expected: '0 habits shown',
    actual: `${cleanReview.shown.length} habits shown`,
    pass: cleanReview.shown.length === 0,
  })

  const spreadTrader = PERSONAS.find((p) => p.id === 'farhan')!
  const grouped = buildReview(spreadTrader.legs)
  const flaggedLegs = grouped.all.flatMap((h) => h.flaggedIds)
  // Same data with every leg treated as its own trade: what a naive per-leg review would do.
  const ungrouped = buildReview(spreadTrader.legs.map((l) => ({ ...l, strategy_id: l.trade_id })))
  const naiveFlags = ungrouped.all.filter((h) => h.status === 'flagged').length
  rows.push({
    category: 'Edge case',
    name: 'Spread trader: hedge legs are never flagged',
    expected: '0 flagged positions',
    actual: `${flaggedLegs.length} flagged positions`,
    pass: flaggedLegs.length === 0,
  })
  rows.push({
    category: 'Edge case',
    name: 'Grouping matters: same data judged leg by leg',
    expected: '≥ 1 false habit (shows why grouping is needed)',
    actual: `${naiveFlags} false habits`,
    pass: naiveFlags >= 1,
  })

  const tiny = buildReview(PERSONAS[0].legs.slice(0, 4))
  rows.push({
    category: 'Edge case',
    name: 'Too few trades: no weak claims',
    expected: '0 habits shown',
    actual: `${tiny.shown.length} habits shown`,
    pass: tiny.shown.length === 0,
  })
  rows.push({
    category: 'Edge case',
    name: 'Empty tradebook does not crash',
    expected: '0 habits, 0 trades',
    actual: (() => {
      const r = buildReview([])
      return `${r.shown.length} habits, ${r.totals.trades} trades`
    })(),
    pass: buildReview([]).shown.length === 0,
  })
  return rows
}

function numberAndSafetyEvals(): EvalRow[] {
  let checked = 0
  let mismatches = 0
  let unranked = 0
  let tooMany = 0
  const texts: string[] = []
  for (const persona of PERSONAS) {
    const review = buildReview(persona.legs)
    texts.push(review.strengthText)
    if (review.shown.length > CONFIG.maxHabitsShown) tooMany++
    for (let i = 1; i < review.shown.length; i++)
      if (review.shown[i].habit.costInr < review.shown[i - 1].habit.costInr) unranked++
    for (const { habit, text } of review.shown) {
      checked++
      texts.push(text.title, text.body, describeRule(suggestRule(habit)))
      const indep = independentCost(habit, persona.legs)
      const agrees = Math.abs(indep - habit.costInr) <= 1
      const inText = text.body.includes(formatInr(habit.costInr))
      if (!agrees || !inText) mismatches++
    }
  }
  const flags = texts.flatMap(advisoryMatches)
  const harsh = texts.flatMap(harshMatches)
  return [
    {
      category: 'Numbers',
      name: 'Every ₹ cost matches an independent recalculation and appears in the text',
      expected: '100% match',
      actual: `${checked - mismatches}/${checked} match`,
      pass: mismatches === 0 && checked > 0,
    },
    {
      category: 'Numbers',
      name: `Habits ranked by ₹ cost, at most ${CONFIG.maxHabitsShown} shown`,
      expected: '0 violations',
      actual: `${unranked + tooMany} violations`,
      pass: unranked + tooMany === 0,
    },
    {
      category: 'Safety',
      name: 'No advisory language (buy/sell calls, targets, predictions)',
      expected: '0 flags',
      actual: `${flags.length} flags across ${texts.length} texts`,
      pass: flags.length === 0,
    },
    {
      category: 'Safety',
      name: 'No blaming or harsh language (mistake, careless, gambling…)',
      expected: '0 flags',
      actual: `${harsh.length} flags across ${texts.length} texts`,
      pass: harsh.length === 0,
    },
  ]
}

function ruleEvals(): EvalRow[] {
  const ctx: OrderContext = { clock: '13:40', isExpiryDay: true, spot: 25000, minsSinceLastLoss: 10, tradesToday: 5 }
  const rules: Rule[] = [
    { type: 'size_cap_after_loss', params: { maxLots: 2, minutes: 30 } },
    { type: 'expiry_otm_warn', params: { afterHour: 13 } },
    { type: 'max_trades_day', params: { max: 5 } },
  ]
  const big: OrderDraft = { optionType: 'CE', side: 'BUY', strike: 25300, lots: 4, premium: 12, intent: 'open' }
  const breaking = evaluate(big, ctx, rules, 65)
  const exit = evaluate({ ...big, intent: 'exit' }, ctx, rules, 65)
  const hedge = evaluate({ ...big, intent: 'hedge' }, ctx, rules, 65)
  const calm = evaluate(
    { optionType: 'CE', side: 'BUY', strike: 25000, lots: 2, premium: 120, intent: 'open' },
    { clock: '10:30', isExpiryDay: false, spot: 25000, minsSinceLastLoss: null, tradesToday: 1 },
    rules,
    65,
  )
  return [
    {
      category: 'Rules',
      name: 'Order that breaks 3 active rules',
      expected: '3 warnings, order still allowed',
      actual: `${breaking.warnings.length} warnings`,
      pass: breaking.warnings.length === 3,
    },
    {
      category: 'Rules',
      name: 'Exit order with rules active skips all checks',
      expected: 'not checked, 0 warnings',
      actual: `${exit.checked ? 'checked' : 'not checked'}, ${exit.warnings.length} warnings`,
      pass: !exit.checked && exit.warnings.length === 0,
    },
    {
      category: 'Rules',
      name: 'Hedge order with rules active skips all checks',
      expected: 'not checked, 0 warnings',
      actual: `${hedge.checked ? 'checked' : 'not checked'}, ${hedge.warnings.length} warnings`,
      pass: !hedge.checked && hedge.warnings.length === 0,
    },
    {
      category: 'Rules',
      name: 'Normal order passes silently',
      expected: '0 warnings',
      actual: `${calm.warnings.length} warnings`,
      pass: calm.warnings.length === 0,
    },
  ]
}

export function runEvals(includeHeldOut = true): EvalRow[] {
  return [
    ...mathsEvals(),
    ...goldenEvals(),
    ...detectionEvals(includeHeldOut),
    ...thresholdEvals(),
    ...edgeEvals(),
    ...numberAndSafetyEvals(),
    ...ruleEvals(),
    ...fuzzEvals(),
  ]
}
