import { CONFIG } from '../engine/config'
import type { HabitId, Leg, OptionType, Side } from '../engine/types'
import { estimateCharges, round2 } from '../engine/util'
import { makeRng, type Rng } from './rng'

export interface Persona {
  id: string
  name: string
  blurb: string
  planted: HabitId[] // ground truth: habits deliberately put in the data
  heldOut?: boolean // not used while tuning thresholds; only checked in the final eval run
  legs: Leg[]
}

const LOT = CONFIG.lotSize.NIFTY
const BASE_LOTS = 2
const MONTH = 'October 2026'

// --- calendar -------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

function tradingDays(): { date: string; expiry: string }[] {
  const out: { date: string; expiry: string }[] = []
  for (let day = 1; day <= 30; day++) {
    const d = new Date(Date.UTC(2026, 9, day))
    const dow = d.getUTCDay()
    if (dow === 0 || dow === 6) continue
    // Weekly expiry: the next Tuesday on or after the trade date.
    const toTue = (2 - dow + 7) % 7
    const exp = new Date(Date.UTC(2026, 9, day + toTue))
    out.push({ date: ymd(d), expiry: ymd(exp) })
  }
  return out
}

const clock = (mins: number) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`
const OPEN = 9 * 60 + 15
const LAST_EXIT = 15 * 60 + 25

// --- trade builder --------------------------------------------------------

interface LegSpec {
  strategy: string
  date: string
  expiry: string
  entryMin: number // minutes from midnight
  holdMin: number
  side: Side
  lots: number
  optionType: OptionType
  strike: number
  premium: number
  exitPremium: number
  spot: number
}

class Book {
  legs: Leg[] = []
  private n = 0
  private s = 0

  newStrategy(prefix: string) {
    this.s += 1
    return `${prefix}-S${pad(this.s)}`
  }

  add(spec: LegSpec): Leg {
    this.n += 1
    const exitMin = Math.min(spec.entryMin + spec.holdMin, LAST_EXIT)
    const entry = round2(spec.premium)
    const exit = round2(Math.max(0.05, spec.exitPremium))
    const leg: Leg = {
      trade_id: `T${String(this.n).padStart(3, '0')}`,
      strategy_id: spec.strategy,
      underlying: 'NIFTY',
      option_type: spec.optionType,
      strike: spec.strike,
      expiry: spec.expiry,
      side: spec.side,
      lots: spec.lots,
      lot_size: LOT,
      entry_time: `${spec.date} ${clock(spec.entryMin)}`,
      exit_time: `${spec.date} ${clock(exitMin)}`,
      entry_price: entry,
      exit_price: exit,
      charges: estimateCharges(entry, exit, spec.lots * LOT),
      spot_at_entry: Math.round(spec.spot),
    }
    this.legs.push(leg)
    return leg
  }
}

interface DayCtx {
  date: string
  expiry: string
  isExpiry: boolean
  spot: number
}

const atm = (spot: number) => Math.round(spot / 50) * 50

// A normal, unremarkable directional option buy: ATM, mid premium, symmetric hold times.
function baseTrade(
  book: Book,
  rng: Rng,
  day: DayCtx,
  entryMin: number,
  opts: { winP?: number; lots?: number; loserHold?: [number, number]; loserPts?: [number, number] } = {},
) {
  const win = rng.chance(opts.winP ?? 0.5)
  const premium = rng.range(80, 180)
  const pts = win ? rng.range(8, 25) : -rng.range(...(opts.loserPts ?? [6, 20]))
  const hold = win ? rng.int(10, 40) : rng.int(...(opts.loserHold ?? [10, 40]))
  const ce = rng.chance(0.5)
  return book.add({
    strategy: book.newStrategy('P'),
    date: day.date,
    expiry: day.expiry,
    entryMin,
    holdMin: hold,
    side: 'BUY',
    lots: opts.lots ?? BASE_LOTS,
    optionType: ce ? 'CE' : 'PE',
    strike: atm(day.spot),
    premium,
    exitPremium: premium + pts,
    spot: day.spot + rng.range(-20, 20),
  })
}

function days(rng: Rng): DayCtx[] {
  let spot = 25000
  return tradingDays().map(({ date, expiry }) => {
    spot = spot * (1 + rng.range(-0.006, 0.006))
    return { date, expiry, isExpiry: date === expiry, spot }
  })
}

// Base schedule: 1–3 normal trades a day (1–2 on expiry days), well spaced.
function baseDay(book: Book, rng: Rng, day: DayCtx, opts: Parameters<typeof baseTrade>[4] = {}) {
  const n = day.isExpiry ? rng.int(1, 2) : rng.int(1, 3)
  const made: Leg[] = []
  for (let i = 0; i < n; i++) {
    const start = OPEN + 10 + i * 95 + rng.int(0, 30)
    made.push(baseTrade(book, rng, day, start, opts))
  }
  return made
}

// --- planted habits -------------------------------------------------------

// Bigger size within 30 minutes of a loss.
function plantRevenge(book: Book, rng: Rng, day: DayCtx, after: Leg, lots = 4) {
  const lossExit = toClockMin(after.exit_time)
  const premium = rng.range(90, 170)
  const win = rng.chance(0.2)
  const pts = win ? rng.range(5, 12) : -rng.range(8, 16)
  book.add({
    strategy: book.newStrategy('P'),
    date: day.date,
    expiry: day.expiry,
    entryMin: lossExit + rng.int(4, 22),
    holdMin: rng.int(10, 35),
    side: 'BUY',
    lots,
    optionType: rng.chance(0.5) ? 'CE' : 'PE',
    strike: atm(day.spot),
    premium,
    exitPremium: premium + pts,
    spot: day.spot,
  })
}

// Cheap far-OTM buys late on expiry day; most decay towards zero.
function plantLottery(book: Book, rng: Rng, day: DayCtx, count: number) {
  for (let i = 0; i < count; i++) {
    const ce = rng.chance(0.5)
    const away = rng.range(0.008, 0.015)
    const strike = ce ? Math.ceil((day.spot * (1 + away)) / 50) * 50 : Math.floor((day.spot * (1 - away)) / 50) * 50
    const premium = rng.range(6, 24)
    const win = rng.chance(0.1)
    book.add({
      strategy: book.newStrategy('P'),
      date: day.date,
      expiry: day.expiry,
      entryMin: 13 * 60 + 10 + i * 30 + rng.int(0, 15),
      holdMin: rng.int(15, 45),
      side: 'BUY',
      lots: BASE_LOTS,
      optionType: ce ? 'CE' : 'PE',
      strike,
      premium,
      exitPremium: win ? premium * rng.range(1.8, 2.5) : premium * rng.range(0.1, 0.4),
      spot: day.spot,
    })
  }
}

// Tiny scalps after the 5th trade of the day: gross barely positive, smaller than charges.
function plantOvertradingDay(book: Book, rng: Rng, day: DayCtx) {
  for (let i = 0; i < 5; i++) baseTrade(book, rng, day, OPEN + 5 + i * 40 + rng.int(0, 10))
  for (let i = 0; i < 4; i++) {
    const premium = rng.range(90, 160)
    const realLoser = rng.chance(0.25)
    const pts = realLoser ? -rng.range(4, 10) : rng.range(0.02, 0.3)
    book.add({
      strategy: book.newStrategy('P'),
      date: day.date,
      expiry: day.expiry,
      entryMin: 13 * 60 + 5 + i * 35 + rng.int(0, 10),
      holdMin: rng.int(2, 8),
      side: 'BUY',
      lots: BASE_LOTS,
      optionType: rng.chance(0.5) ? 'CE' : 'PE',
      strike: atm(day.spot),
      premium,
      exitPremium: premium + pts,
      spot: day.spot,
    })
  }
}

// Bull call spread: long ATM call + short call 200 points higher, same strategy_id.
function spread(book: Book, rng: Rng, day: DayCtx, entryMin: number, cheapOtm = false) {
  const s = book.newStrategy('SP')
  const up = rng.chance(0.5)
  const longStrike = cheapOtm ? Math.ceil((day.spot * 1.008) / 50) * 50 : atm(day.spot)
  const longPrem = cheapOtm ? rng.range(10, 24) : rng.range(100, 160)
  const shortPrem = cheapOtm ? longPrem * rng.range(0.3, 0.45) : longPrem * rng.range(0.35, 0.5)
  const hold = rng.int(20, 60)
  const longMove = up ? rng.range(10, 30) : -rng.range(8, 22)
  const shortMove = longMove * rng.range(0.4, 0.6)
  for (const [side, strike, prem, move] of [
    ['BUY', longStrike, longPrem, cheapOtm ? (up ? longPrem * 0.8 : -longPrem * 0.7) : longMove],
    ['SELL', longStrike + 200, shortPrem, cheapOtm ? (up ? shortPrem * 0.5 : -shortPrem * 0.8) : shortMove],
  ] as [Side, number, number, number][]) {
    book.add({
      strategy: s,
      date: day.date,
      expiry: day.expiry,
      entryMin,
      holdMin: hold,
      side,
      lots: BASE_LOTS,
      optionType: 'CE',
      strike,
      premium: prem,
      exitPremium: prem + move,
      spot: day.spot,
    })
  }
}

function toClockMin(ts: string) {
  const [h, m] = ts.slice(11, 16).split(':').map(Number)
  return h * 60 + m
}

// --- personas -------------------------------------------------------------

function build(seed: number, fill: (book: Book, rng: Rng, ds: DayCtx[]) => void): Leg[] {
  const rng = makeRng(seed)
  const book = new Book()
  fill(book, rng, days(rng))
  return book.legs.sort((a, b) => a.entry_time.localeCompare(b.entry_time))
}

// Revenge trades go on non-expiry days only, after the day's first losing base trade.
function withRevenge(book: Book, rng: Rng, ds: DayCtx[], target: number, baseOpts = {}) {
  let planted = 0
  for (const day of ds) {
    const made = baseDay(book, rng, day, baseOpts)
    const loss = made.find((l) => l.exit_price < l.entry_price)
    if (!day.isExpiry && loss && planted < target && made.length <= 3) {
      plantRevenge(book, rng, day, loss)
      planted++
    }
  }
}

export const PERSONAS: Persona[] = [
  {
    id: 'rahul',
    name: 'Rahul',
    blurb: 'Index option buyer, 3 months on Nubra',
    planted: ['revenge_sizing'],
    legs: build(101, (book, rng, ds) => withRevenge(book, rng, ds, 9)),
  },
  {
    id: 'sneha',
    name: 'Sneha',
    blurb: 'Weekly options trader, active on expiry days',
    planted: ['expiry_lottery'],
    legs: build(202, (book, rng, ds) => {
      for (const day of ds) {
        baseDay(book, rng, day)
        if (day.isExpiry) plantLottery(book, rng, day, 3)
      }
    }),
  },
  {
    id: 'arjun',
    name: 'Arjun',
    blurb: 'Swing-style option buyer, 5 months on Nubra',
    planted: ['holding_losers'],
    legs: build(303, (book, rng, ds) => {
      for (const day of ds) baseDay(book, rng, day, { loserHold: [60, 150], loserPts: [10, 30] })
    }),
  },
  {
    id: 'kavya',
    name: 'Kavya',
    blurb: 'High-frequency intraday trader',
    planted: ['overtrading', 'cost_drag'],
    legs: build(404, (book, rng, ds) => {
      let busy = 0
      for (const day of ds) {
        if (!day.isExpiry && busy < 8 && rng.chance(0.6)) {
          plantOvertradingDay(book, rng, day)
          busy++
        } else baseDay(book, rng, day)
      }
    }),
  },
  {
    id: 'vikram',
    name: 'Vikram',
    blurb: 'Option buyer, 1 month on Nubra',
    planted: ['revenge_sizing', 'expiry_lottery'],
    legs: build(505, (book, rng, ds) => {
      withRevenge(book, rng, ds.filter((d) => !d.isExpiry), 8)
      for (const day of ds.filter((d) => d.isExpiry)) {
        baseDay(book, rng, day)
        plantLottery(book, rng, day, 3)
      }
    }),
  },
  {
    id: 'meera',
    name: 'Meera',
    blurb: 'Disciplined option buyer (no planted habits)',
    planted: [],
    legs: build(606, (book, rng, ds) => {
      for (const day of ds) baseDay(book, rng, day, { winP: 0.55 })
    }),
  },
  {
    id: 'farhan',
    name: 'Farhan',
    blurb: 'Spread trader: every position is hedged (no planted habits)',
    planted: [],
    legs: build(707, (book, rng, ds) => {
      for (const day of ds) {
        const n = day.isExpiry ? 1 : rng.int(1, 3)
        for (let i = 0; i < n; i++) spread(book, rng, day, OPEN + 15 + i * 100 + rng.int(0, 20))
        // Expiry-day spreads with a cheap OTM long leg: per-leg logic would wrongly call these lottery buys.
        if (day.isExpiry) for (let i = 0; i < 2; i++) spread(book, rng, day, 13 * 60 + 15 + i * 40, true)
      }
    }),
  },
  {
    id: 'held-out',
    name: 'Ishaan',
    blurb: 'Held-out test trader (checked only in the final eval run)',
    planted: ['revenge_sizing', 'holding_losers'],
    heldOut: true,
    legs: build(808, (book, rng, ds) => withRevenge(book, rng, ds, 8, { loserHold: [70, 160], loserPts: [10, 28] })),
  },
]

export const DATA_MONTH = MONTH
