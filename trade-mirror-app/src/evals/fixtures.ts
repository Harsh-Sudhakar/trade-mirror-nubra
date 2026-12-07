import type { Leg } from '../engine/types'
import { estimateCharges } from '../engine/util'

// Hand-built leg for fixtures. Charges use the same illustrative model as the sample data.
export function fixtureLeg(p: Partial<Leg> & { trade_id: string }): Leg {
  const base: Leg = {
    trade_id: p.trade_id,
    strategy_id: p.strategy_id ?? p.trade_id,
    underlying: 'NIFTY',
    option_type: 'CE',
    strike: 25000,
    expiry: '2026-10-06',
    side: 'BUY',
    lots: 2,
    lot_size: 65,
    entry_time: '2026-10-01 10:00',
    exit_time: '2026-10-01 10:20',
    entry_price: 100,
    exit_price: 110,
    charges: 0,
    spot_at_entry: 25000,
  }
  const leg = { ...base, ...p }
  if (p.charges === undefined) leg.charges = estimateCharges(leg.entry_price, leg.exit_price, leg.lots * leg.lot_size)
  return leg
}
