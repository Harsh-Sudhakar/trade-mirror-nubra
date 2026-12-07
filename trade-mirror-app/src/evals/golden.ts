import { costDrag, expiryLottery, holdingLosers, overtrading, revengeSizing } from '../engine/detectors'
import { toPositions } from '../engine/enrich'
import type { HabitResult, Leg, Position } from '../engine/types'
import { fixtureLeg } from './fixtures'
import type { EvalRow } from './runEvals'

// Golden set: one tiny tradebook per habit, with the ₹ cost worked out by hand in the comments.
// Lot size 65, 2 lots (130 units) unless stated. Charges = 40 + 0.0011 × (entry + exit) × qty.

export interface GoldenCase {
  habit: string
  setup: string
  working: string
  expectIds: string[]
  expectCost: number
  run: () => HabitResult
}

const t = (day: number, hhmm: string) => `2026-10-${String(day).padStart(2, '0')} ${hhmm}`
const at = (legs: Leg[], fn: (ps: Position[]) => HabitResult) => () => fn(toPositions(legs))

export const GOLDEN: GoldenCase[] = [
  {
    habit: 'Sizing up after a loss (trap: a winning oversized trade)',
    setup: '6 small wins at 2 lots, one 2-lot loss, then two 4-lot trades within 30 min: one loses ₹2,694.34, one wins ₹2,499.94',
    working: 'Only the extra 2 of 4 lots count: −2,694.34 × ½ + 2,499.94 × ½ = −₹97.20. The win offsets the loss.',
    expectIds: ['REV', 'REV2'],
    expectCost: -97.2,
    run: at(
      [
        ...[0, 1, 2, 3, 4, 5].map((i) => fixtureLeg({ trade_id: `W${i}`, entry_time: t(1, `1${i}:00`), exit_time: t(1, `1${i}:10`) })),
        fixtureLeg({ trade_id: 'LOSS', exit_price: 90, entry_time: t(2, '10:00'), exit_time: t(2, '10:20') }),
        // gross (90 − 100) × 260 = −2,600; charges 40 + 0.0011 × 190 × 260 = 94.34; net −2,694.34
        fixtureLeg({ trade_id: 'REV', lots: 4, exit_price: 90, entry_time: t(2, '10:30'), exit_time: t(2, '10:50') }),
        // gross (110 − 100) × 260 = 2,600; charges 40 + 0.0011 × 210 × 260 = 100.06; net 2,499.94
        fixtureLeg({ trade_id: 'REV2', lots: 4, exit_price: 110, entry_time: t(2, '11:00'), exit_time: t(2, '11:20') }),
      ],
      revengeSizing,
    ),
  },
  {
    habit: 'Cheap options on expiry day (traps: a ₹40 option, and a spread)',
    setup: 'On expiry day, NIFTY 25,000: a 25,200 call bought at ₹20 sold at ₹4; the same at ₹40; and a spread with a ₹20 long leg',
    working: 'Only the ₹20 single buy counts: (4 − 20) × 130 = −2,080, minus ₹43.43 charges = −₹2,123.43.',
    expectIds: ['CHEAP'],
    expectCost: -2123.43,
    run: at(
      [
        // charges 40 + 0.0011 × 24 × 130 = 43.43
        fixtureLeg({ trade_id: 'CHEAP', strike: 25200, entry_price: 20, exit_price: 4, expiry: '2026-10-06', entry_time: t(6, '13:30'), exit_time: t(6, '14:00') }),
        fixtureLeg({ trade_id: 'PRICEY', strike: 25200, entry_price: 40, exit_price: 10, expiry: '2026-10-06', entry_time: t(6, '13:40'), exit_time: t(6, '14:10') }),
        fixtureLeg({ trade_id: 'SPa', strategy_id: 'SPREAD', strike: 25200, entry_price: 20, exit_price: 4, expiry: '2026-10-06', entry_time: t(6, '13:50'), exit_time: t(6, '14:20') }),
        fixtureLeg({ trade_id: 'SPb', strategy_id: 'SPREAD', side: 'SELL', strike: 25400, entry_price: 8, exit_price: 1, expiry: '2026-10-06', entry_time: t(6, '13:50'), exit_time: t(6, '14:20') }),
      ],
      expiryLottery,
    ),
  },
  {
    habit: 'Holding losers longer',
    setup: '5 wins held 10 min; losers held 15, 15, 60, 60, 60 min, losing ₹588.03, ₹588.03, ₹1,107.46, ₹1,626.88, ₹2,146.31',
    working: 'Median loss = −1,107.46. Only the loss beyond it counts on the 60-min losers: 0 + (−519.42) + (−1,038.85) = −₹1,558.27.',
    expectIds: ['L60a', 'L60b', 'L60c'],
    expectCost: -1558.27,
    run: at(
      [
        ...[0, 1, 2, 3, 4].map((i) => fixtureLeg({ trade_id: `W${i}`, entry_time: t(1 + i, '10:00'), exit_time: t(1 + i, '10:10') })),
        fixtureLeg({ trade_id: 'L15a', exit_price: 96, entry_time: t(8, '10:00'), exit_time: t(8, '10:15') }),
        fixtureLeg({ trade_id: 'L15b', exit_price: 96, entry_time: t(9, '10:00'), exit_time: t(9, '10:15') }),
        fixtureLeg({ trade_id: 'L60a', exit_price: 92, entry_time: t(12, '10:00'), exit_time: t(12, '11:00') }),
        fixtureLeg({ trade_id: 'L60b', exit_price: 88, entry_time: t(13, '10:00'), exit_time: t(13, '11:00') }),
        fixtureLeg({ trade_id: 'L60c', exit_price: 84, entry_time: t(14, '10:00'), exit_time: t(14, '11:00') }),
      ],
      holdingLosers,
    ),
  },
  {
    habit: 'Too many trades in a day',
    setup: '7 trades on one day: the first 5 win; the 6th sells at ₹94 and the 7th at ₹90',
    working: '6th: −780 − 67.74 = −847.74. 7th: −1,300 − 67.17 = −1,367.17. Total −₹2,214.91.',
    expectIds: ['T6', 'T7'],
    expectCost: -2214.91,
    run: at(
      [
        ...[1, 2, 3, 4, 5].map((i) => fixtureLeg({ trade_id: `T${i}`, entry_time: t(1, `1${i - 1}:00`), exit_time: t(1, `1${i - 1}:10`) })),
        fixtureLeg({ trade_id: 'T6', exit_price: 94, entry_time: t(1, '14:30'), exit_time: t(1, '14:40') }),
        fixtureLeg({ trade_id: 'T7', exit_price: 90, entry_time: t(1, '15:00'), exit_time: t(1, '15:10') }),
      ],
      overtrading,
    ),
  },
  {
    habit: 'Charges eating small wins (trap: a win that covers its charges)',
    setup: 'One trade bought ₹100, sold ₹100.20; another sold at ₹101',
    working: 'First: gross ₹26 is below charges of ₹68.63, so it counts: −₹68.63. Second: gross ₹130 beats its ₹68.74 charges, so it doesn’t.',
    expectIds: ['SMALL'],
    expectCost: -68.63,
    run: at(
      [
        fixtureLeg({ trade_id: 'SMALL', exit_price: 100.2, entry_time: t(1, '10:00'), exit_time: t(1, '10:05') }),
        fixtureLeg({ trade_id: 'OK', exit_price: 101, entry_time: t(2, '10:00'), exit_time: t(2, '10:05') }),
      ],
      costDrag,
    ),
  },
]

export function goldenEvals(): EvalRow[] {
  return GOLDEN.map((g) => {
    const r = g.run()
    const ids = [...r.flaggedIds].sort().join(', ') || 'none'
    const want = [...g.expectIds].sort().join(', ')
    const pass = ids === want && Math.abs(r.costInr - g.expectCost) < 0.005
    return {
      category: 'Golden',
      name: `By hand: ${g.habit}`,
      expected: `flags ${want}; cost ₹${g.expectCost.toFixed(2)}`,
      actual: `flags ${ids}; cost ₹${r.costInr.toFixed(2)}`,
      pass,
    }
  })
}
