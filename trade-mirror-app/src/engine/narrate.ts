import type { Strength } from './review'
import type { HabitId, HabitResult } from './types'
import { formatInr } from './util'

export interface Narration {
  title: string
  body: string
}

// Templates only describe past behaviour and only fill slots from computed facts. No advice, no new numbers.
const TEMPLATES: Record<HabitId, (f: Record<string, number>) => Narration> = {
  revenge_sizing: (f) => ({
    title: 'Sizing up after a loss',
    body: `${f.count} times, you opened a bigger position (about ${f.avgLots} lots against your usual ${f.usualLots}) within ${f.windowMin} minutes of a loss. The extra size cost you ${formatInr(f.cost)}.`,
  }),
  expiry_lottery: (f) => ({
    title: 'Cheap options on expiry day',
    body: `You bought ${f.count} cheap out-of-the-money options (premium ${formatInr(f.maxPremium)} or less) on expiry day. ${f.losers} of them lost money. Together they cost you ${formatInr(f.cost)}.`,
  }),
  holding_losers: (f) => ({
    title: 'Holding losing trades longer',
    body: `You held losing trades ${f.ratio}× longer than winning ones (${f.lossHold} min against ${f.winHold} min). On the ${f.count} longest-held losers, the loss beyond your typical loss was about ${formatInr(f.cost)} (estimate).`,
  }),
  overtrading: (f) => ({
    title: `Trades after your ${f.afterN}th of the day`,
    body: `On ${f.days} days you placed more than ${f.afterN} trades. Those ${f.count} later trades lost ${formatInr(f.cost)} in total.`,
  }),
  cost_drag: (f) => ({
    title: 'Charges eating small wins',
    body: `${f.count} trades made money before charges but lost money after them. Charges on those trades came to ${formatInr(f.cost)}.`,
  }),
}

export const narrateHabit = (h: HabitResult): Narration => TEMPLATES[h.habitId](h.facts)

export function narrateStrength(s: Strength | null): string {
  if (!s) return 'You took the time to review your month. Most traders never do.'
  return `Your ${s.trades} trades ${s.label} made ${formatInr(s.net)} after charges.`
}

export const HABIT_NAMES: Record<HabitId, string> = {
  revenge_sizing: 'Sizing up after a loss',
  expiry_lottery: 'Cheap options on expiry day',
  holding_losers: 'Holding losing trades longer',
  overtrading: 'Too many trades in a day',
  cost_drag: 'Charges eating small wins',
}
