export type OptionType = 'CE' | 'PE'
export type Side = 'BUY' | 'SELL'

// One leg of a round-trip trade, as a broker tradebook would record it.
export interface Leg {
  trade_id: string
  strategy_id: string // legs placed together (e.g. a spread) share this
  underlying: string
  option_type: OptionType
  strike: number
  expiry: string // YYYY-MM-DD
  side: Side
  lots: number
  lot_size: number
  entry_time: string // YYYY-MM-DD HH:mm
  exit_time: string
  entry_price: number // premium per unit
  exit_price: number
  charges: number // ₹, both sides of the round trip
  spot_at_entry: number
}

// A strategy-level unit: single-leg trades and multi-leg spreads are judged as one position.
export interface Position {
  id: string
  legs: Leg[]
  multiLeg: boolean
  underlying: string
  side: Side | 'MULTI'
  lots: number
  date: string
  entryClock: string
  entryMin: number
  exitMin: number
  holdMin: number
  grossPnl: number
  charges: number
  netPnl: number
  isWin: boolean
  isExpiryDay: boolean
  otmPct: number | null // single-leg only; positive = out of the money
  premium: number | null // single-leg only
  dayRank: number // 1 = first position of the day
  minsSinceLastLoss: number | null
}

export type HabitId =
  | 'revenge_sizing'
  | 'expiry_lottery'
  | 'holding_losers'
  | 'overtrading'
  | 'cost_drag'

export type HabitStatus = 'flagged' | 'insufficient' | 'clear'

export interface HabitResult {
  habitId: HabitId
  status: HabitStatus
  flaggedIds: string[]
  costInr: number // negative = money lost to the habit
  perPosition: Record<string, number> // each flagged position's share of costInr
  isEstimate: boolean
  facts: Record<string, number>
}
