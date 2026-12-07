import { CONFIG } from './config'
import type { HabitResult, OptionType, Side } from './types'
import { estimateCharges, formatInr } from './util'

export type RuleType = 'size_cap_after_loss' | 'expiry_otm_warn' | 'loser_reminder' | 'max_trades_day' | 'charges_share_warn'

export interface Rule {
  type: RuleType
  params: Record<string, number>
}

export interface OrderDraft {
  optionType: OptionType
  side: Side
  strike: number
  lots: number
  premium: number
  // Only 'open' adds risk. Exits and hedges always go through untouched.
  intent: 'open' | 'exit' | 'hedge'
}

export interface OrderContext {
  clock: string // HH:mm
  isExpiryDay: boolean
  spot: number
  minsSinceLastLoss: number | null
  tradesToday: number
}

export interface RuleCheck {
  checked: boolean
  warnings: string[]
}

// One opt-in rule per habit, pre-filled from the trader's own numbers.
export function suggestRule(h: HabitResult): Rule {
  switch (h.habitId) {
    case 'revenge_sizing':
      return { type: 'size_cap_after_loss', params: { maxLots: h.facts.usualLots, minutes: h.facts.windowMin } }
    case 'expiry_lottery':
      return { type: 'expiry_otm_warn', params: { afterHour: 13 } }
    case 'holding_losers':
      return { type: 'loser_reminder', params: { minutes: Math.max(10, h.facts.winHold * 2) } }
    case 'overtrading':
      return { type: 'max_trades_day', params: { max: h.facts.afterN } }
    case 'cost_drag':
      return { type: 'charges_share_warn', params: { pct: 10 } }
  }
}

export function describeRule(r: Rule): string {
  const p = r.params
  switch (r.type) {
    case 'size_cap_after_loss':
      return `Warn me if I open more than ${p.maxLots} lots within ${p.minutes} minutes of a loss`
    case 'expiry_otm_warn':
      return `Warn me before an out-of-the-money buy on expiry day after ${p.afterHour}:00`
    case 'loser_reminder':
      return `Remind me when a losing trade has been open for ${p.minutes} minutes`
    case 'max_trades_day':
      return `Warn me before my trade number ${p.max + 1} of the day`
    case 'charges_share_warn':
      return `Warn me when estimated charges are more than ${p.pct}% of the premium I pay`
  }
}

function otmPct(o: OrderDraft, spot: number) {
  return o.optionType === 'CE' ? (o.strike - spot) / spot : (spot - o.strike) / spot
}

// Rules never block. They add a confirm step, and only for orders that add risk.
export function evaluate(order: OrderDraft, ctx: OrderContext, rules: Rule[], lotSize: number): RuleCheck {
  if (order.intent !== 'open') return { checked: false, warnings: [] }
  const warnings: string[] = []
  const qty = order.lots * lotSize
  for (const r of rules) {
    const p = r.params
    switch (r.type) {
      case 'size_cap_after_loss':
        if (ctx.minsSinceLastLoss !== null && ctx.minsSinceLastLoss <= p.minutes && order.lots > p.maxLots)
          warnings.push(
            `Your last loss was ${ctx.minsSinceLastLoss} minutes ago, and this order is ${order.lots} lots. Your rule caps it at ${p.maxLots} lots for ${p.minutes} minutes after a loss.`,
          )
        break
      case 'expiry_otm_warn': {
        const hour = Number(ctx.clock.slice(0, 2))
        if (
          ctx.isExpiryDay &&
          order.side === 'BUY' &&
          hour >= p.afterHour &&
          otmPct(order, ctx.spot) >= CONFIG.expiryLottery.minOtmPct
        )
          warnings.push(`This is an out-of-the-money buy after ${p.afterHour}:00 on expiry day, which your rule asks you to pause on.`)
        break
      }
      case 'max_trades_day':
        if (ctx.tradesToday >= p.max)
          warnings.push(`This would be trade number ${ctx.tradesToday + 1} today. Your rule is ${p.max} a day.`)
        break
      case 'charges_share_warn': {
        const premiumPaid = order.premium * qty
        const charges = estimateCharges(order.premium, order.premium, qty)
        const pct = premiumPaid > 0 ? (charges / premiumPaid) * 100 : 0
        if (pct > p.pct)
          warnings.push(
            `Estimated charges of ${formatInr(charges)} are ${Math.round(pct)}% of the ${formatInr(premiumPaid)} premium. Your rule warns above ${p.pct}%.`,
          )
        break
      }
      case 'loser_reminder':
        break // fires on open positions, not at order time
    }
  }
  return { checked: true, warnings }
}
